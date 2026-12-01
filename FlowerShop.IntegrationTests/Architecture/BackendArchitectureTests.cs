using System.Reflection;
using System.Xml.Linq;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.API.Authentication;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Interfaces;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Infrastructure.Data;
using FlowerShop.Infrastructure.DependencyInjection;
using FlowerShop.Application;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace FlowerShop.IntegrationTests.Architecture;

public sealed class BackendArchitectureTests
{
    private static readonly Dictionary<string, string[]> References = new(StringComparer.Ordinal)
    {
        ["Domain"] = [],
        ["Infrastructure"] = ["Domain"],
        ["Application"] = ["Domain"],
        ["Utility"] = [],
        ["API"] = ["Application", "Infrastructure", "Utility"],
        ["IntegrationTests"] = ["Application", "Infrastructure", "API"]
    };

    [Fact]
    public void Solution_ShouldContainExactlyTheReviewedProjects()
    {
        var root = FindRoot();
        var solution = XDocument.Load(Path.Combine(root, "FlowerShop.slnx"));
        var actual = solution.Descendants("Project").Select(x => NormalizePath(root, RequiredAttribute(x, "Path")));
        var expected = References.Keys.Select(x => ProjectPath(root, x));
        Assert.Equal(expected.OrderBy(x => x, StringComparer.Ordinal), actual.OrderBy(x => x, StringComparer.Ordinal));
    }

    [Fact]
    public void ProjectReferences_ShouldPreserveReviewedDependencyGraph()
    {
        var root = FindRoot();
        foreach (var (name, dependencies) in References)
        {
            var path = ProjectPath(root, name);
            var project = XDocument.Load(path);
            var actual = project.Descendants("ProjectReference")
                .Select(x => NormalizePath(Path.GetDirectoryName(path)!, RequiredAttribute(x, "Include")));
            var expected = dependencies.Select(x => ProjectPath(root, x));
            Assert.True(expected.OrderBy(x => x, StringComparer.Ordinal).SequenceEqual(actual.OrderBy(x => x, StringComparer.Ordinal), StringComparer.Ordinal),
                $"Unexpected direct project references: FlowerShop.{name}. Review the architecture before changing this baseline.");
        }
    }

    [Fact]
    public void ProjectSettings_ShouldPreserveNet10AndDomainIsolation()
    {
        var root = FindRoot();
        foreach (var name in References.Keys)
        {
            var project = XDocument.Load(ProjectPath(root, name));
            Assert.Equal("net10.0", Assert.Single(project.Descendants("TargetFramework")).Value);
            Assert.Equal("enable", Assert.Single(project.Descendants("Nullable")).Value);
            Assert.Equal("enable", Assert.Single(project.Descendants("ImplicitUsings")).Value);
            if (name is "Domain" or "Utility")
            {
                Assert.Empty(project.Descendants("PackageReference"));
                Assert.Empty(project.Descendants("FrameworkReference"));
                Assert.Empty(project.Descendants("Reference"));
            }
        }
    }

    [Fact]
    public void CompiledLayers_ShouldNotReferenceForbiddenLayersOrProviders()
    {
        CheckReferences(typeof(User).Assembly, [],
            ["Microsoft.EntityFrameworkCore", "Microsoft.AspNetCore", "Microsoft.Extensions", "Microsoft.Data.SqlClient", "CloudinaryDotNet", "System.Data.SqlClient", "Microsoft.OData"]);
        CheckReferences(typeof(global::FlowerShop.Application.DependencyInjection).Assembly, ["Domain"],
            ["Microsoft.EntityFrameworkCore", "Microsoft.Data.SqlClient", "System.Data.SqlClient", "CloudinaryDotNet", "Microsoft.AspNetCore.Mvc", "Microsoft.AspNetCore.OData", "Microsoft.OData"]);
        CheckReferences(typeof(FlowerShopDbContext).Assembly, ["Domain"],
            ["Microsoft.AspNetCore.Mvc", "Microsoft.AspNetCore.OData"]);
        CheckReferences(typeof(global::FlowerShop.API.Program).Assembly, ["Domain", "Application", "Infrastructure", "Utility"], []);
    }

    [Fact]
    public void Controllers_ShouldNotInjectRepositoriesOrInfrastructureDirectly()
    {
        var controllers = typeof(global::FlowerShop.API.Program).Assembly.GetTypes()
            .Where(x => x.IsClass && !x.IsAbstract && typeof(ControllerBase).IsAssignableFrom(x)).ToArray();
        Assert.NotEmpty(controllers);
        foreach (var controller in controllers)
        foreach (var parameter in controller.GetConstructors().SelectMany(x => x.GetParameters()))
        {
            var type = parameter.ParameterType;
            var ns = type.Namespace ?? string.Empty;
            Assert.False(ns.StartsWith("FlowerShop.Infrastructure", StringComparison.Ordinal) ||
                         ns.StartsWith("FlowerShop.Domain.Interfaces", StringComparison.Ordinal) ||
                         ns.StartsWith("Microsoft.EntityFrameworkCore", StringComparison.Ordinal),
                $"{controller.Name} directly depends on {type.FullName}.");
        }
    }

    [Fact]
    public void ApplicationAndInfrastructure_ShouldRegisterAndValidateCoreDependencies()
    {
        // Structural DI check only. No database connection or Cloudinary request is made.
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddOptions();
        services.AddSingleton<IConfiguration>(new ConfigurationBuilder().Build());
        // Match the API composition root's JWT service registration without starting a web host.
        services.AddScoped<IJwtTokenService, JwtTokenService>();
        services.AddApplication();
        services.AddInfrastructure("Server=localhost;Database=FlowerShop_Test;Integrated Security=True;MultipleActiveResultSets=False");

        var domain = typeof(User).Assembly;
        var app = typeof(global::FlowerShop.Application.DependencyInjection).Assembly;
        var infrastructure = typeof(FlowerShopDbContext).Assembly;
        var contracts = domain.GetTypes().Where(x => x.IsInterface &&
            (x.Namespace == "FlowerShop.Domain.Interfaces.Repositories" || x == typeof(IUnitOfWork)))
            .Concat(app.GetTypes().Where(x => x.IsInterface &&
                (x.Namespace == "FlowerShop.Application.Interfaces.Queries" || x.Namespace == "FlowerShop.Application.Interfaces.Services")))
            .ToArray();
        Assert.Contains(typeof(INotificationCommandService), contracts);
        Assert.Contains(typeof(INotificationReadRepository), contracts);
        foreach (var contract in contracts)
        {
            var registrations = services.Where(x => x.ServiceType == contract).ToArray();
            var descriptor = Assert.Single(registrations);
            Assert.Equal(ServiceLifetime.Scoped, descriptor.Lifetime);
            Assert.NotNull(descriptor.ImplementationType);
            var expectedAssembly = contract == typeof(IJwtTokenService) ? typeof(JwtTokenService).Assembly
                : contract.Assembly == domain ? infrastructure : app;
            Assert.Equal(expectedAssembly, descriptor.ImplementationType!.Assembly);
        }
        using var provider = services.BuildServiceProvider(new ServiceProviderOptions
        {
            ValidateOnBuild = true,
            ValidateScopes = true
        });
        using var scope = provider.CreateScope();
        // Resolve critical notification services and shared UoW without executing queries.
        Assert.NotNull(scope.ServiceProvider.GetRequiredService<INotificationCommandService>());
        Assert.NotNull(scope.ServiceProvider.GetRequiredService<global::FlowerShop.Application.Interfaces.Queries.INotificationQueryService>());
        Assert.Same(scope.ServiceProvider.GetRequiredService<IUnitOfWork>(), scope.ServiceProvider.GetRequiredService<IUnitOfWork>());
    }

    private static void CheckReferences(Assembly assembly, string[] allowedLayers, string[] forbiddenPrefixes)
    {
        var allowed = allowedLayers.Select(x => "FlowerShop." + x).ToHashSet(StringComparer.Ordinal);
        foreach (var reference in assembly.GetReferencedAssemblies())
        {
            var name = reference.Name ?? string.Empty;
            Assert.False(name.StartsWith("FlowerShop.", StringComparison.Ordinal) && !allowed.Contains(name),
                $"{assembly.GetName().Name} references forbidden project assembly {name}.");
            Assert.False(forbiddenPrefixes.Any(prefix => name.Equals(prefix, StringComparison.Ordinal) || name.StartsWith(prefix + ".", StringComparison.Ordinal)),
                $"{assembly.GetName().Name} references forbidden provider/framework {name}.");
        }
    }

    private static string FindRoot()
    {
        for (DirectoryInfo? dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
            if (File.Exists(Path.Combine(dir.FullName, "FlowerShop.slnx"))) return dir.FullName;
        throw new InvalidOperationException("Run architecture tests from a build inside the FlowerShop repository. Source project files are required.");
    }

    private static string ProjectPath(string root, string name) => Path.GetFullPath(Path.Combine(root, "FlowerShop." + name, "FlowerShop." + name + ".csproj"));
    private static string NormalizePath(string root, string path) => Path.GetFullPath(Path.Combine(root, path.Replace('\\', Path.DirectorySeparatorChar).Replace('/', Path.DirectorySeparatorChar)));
    private static string RequiredAttribute(XElement element, string name) => (string?)element.Attribute(name) ?? throw new InvalidOperationException($"Missing {name}: {element.Name}");
}
