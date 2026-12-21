using FlowerShop.Domain.Interfaces;
using FlowerShop.Domain.Interfaces.Repositories;
using FlowerShop.Infrastructure.Data;
using FlowerShop.Infrastructure.Repositories;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace FlowerShop.Infrastructure.DependencyInjection;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        string connectionString)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(connectionString);

        // Register DbContext
        services.AddDbContext<FlowerShopDbContext>(options =>
            options.UseSqlServer(connectionString));

        // Register Generic Repository
        services.AddScoped(typeof(IGenericRepository<>), typeof(GenericRepository<>));

        // Register Read-Only Query Repository
        services.AddScoped(typeof(IReadOnlyQueryRepository<>), typeof(ReadOnlyQueryRepository<>));

        // Register Unit of Work
        services.AddScoped<IUnitOfWork, UnitOfWork.UnitOfWork>();

        // Register Product Stock Repository
        services.AddScoped<IProductStockRepository, ProductStockRepository>();
        services.AddScoped<IImageStorageRepository, CloudinaryImageRepository>();
        services.AddScoped<IProductImagePrimaryRepository, ProductImagePrimaryRepository>();
        services.AddScoped<IOrderReadRepository, OrderReadRepository>();
        services.AddScoped<IAdminOrderReadRepository, AdminOrderReadRepository>();
        services.AddScoped<IPaymentReadRepository, PaymentReadRepository>();
        services.AddScoped<IOutboxRepository, OutboxRepository>();
        services.AddScoped<IAccountTokenRepository, AccountTokenRepository>();
        services.AddScoped<IAdminVoucherReadRepository, AdminVoucherReadRepository>();
        services.AddScoped<IVoucherUsageReadRepository,VoucherUsageReadRepository>();
        services.AddScoped<ICustomerVoucherReadRepository, CustomerVoucherReadRepository>();
        services.AddScoped<IVoucherUsageWriteRepository, VoucherUsageWriteRepository>();
        services.AddScoped<IReviewReadRepository, ReviewReadRepository>();

        services.AddScoped<IAdminReviewReadRepository, AdminReviewReadRepository>();

        services.AddScoped<IProductRatingReadRepository, ProductRatingReadRepository>();
        services.AddScoped<INotificationReadRepository, NotificationReadRepository>();
        services.AddScoped<INotificationWriteRepository, NotificationWriteRepository>();
        services.AddScoped<IChatRepository, ChatRepository>();

        return services;
    }
}
