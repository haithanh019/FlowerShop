using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Enums;
using Microsoft.AspNetCore.Authentication.JwtBearer;

namespace FlowerShop.API.Authentication;

public sealed class JwtUserValidationEvents(
    IUserAccessService userAccessService) : JwtBearerEvents
{
    public override async Task TokenValidated(TokenValidatedContext context)
    {
        // Do not let FindFirst() select one identity while authorization sees
        // another role claim. The issuer produces exactly one subject and role.
        if (context.Principal is not { } principal)
        {
            context.Fail("Token is no longer valid.");
            return;
        }

        var subjects = principal.FindAll("sub").ToArray();
        var roles = principal.FindAll("role").ToArray();
        if (subjects.Length != 1 || roles.Length != 1 ||
            !Guid.TryParse(subjects[0].Value, out var userId) || userId == Guid.Empty ||
            roles[0].Value is not (nameof(UserRole.Customer) or nameof(UserRole.Admin)))
        {
            context.Fail("Token is no longer valid.");
            return;
        }

        if (!await userAccessService.IsActiveWithRoleAsync(
                userId, roles[0].Value, context.HttpContext.RequestAborted))
            context.Fail("Token is no longer valid.");
    }
}
