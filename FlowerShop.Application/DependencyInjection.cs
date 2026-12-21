using FlowerShop.Application.Common.Payments;
using FlowerShop.Application.Common.Pricing;
using FlowerShop.Application.Common.Realtime;
using FlowerShop.Application.Interfaces.Queries;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Application.Queries;
using FlowerShop.Application.Services;
using FlowerShop.Domain.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace FlowerShop.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(
        this IServiceCollection services)
    {
        ArgumentNullException.ThrowIfNull(services);

        // Register Query Services
        services.AddScoped<ICategoryQueryService,CategoryQueryService>();
        services.AddScoped<IProductQueryService,ProductQueryService>();
        services.AddScoped<IProductImageQueryService, ProductImageQueryService>();
        services.AddScoped<ICartQueryService, CartQueryService>();
        services.AddScoped<IOrderQueryService, OrderQueryService>();
        services.AddScoped<IAdminOrderQueryService, AdminOrderQueryService>();

        // Register Application Services
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IAccountRecoveryService, AccountRecoveryService>();
        services.AddScoped<IPasswordHasher<User>,PasswordHasher<User>>();

        // Register Domain Services
        services.AddScoped<IUserAccessService, UserAccessService>();
        services.AddScoped<ICategoryService, CategoryService>();
        services.AddScoped<IProductService, ProductService>();
        services.AddScoped<IProductStockService, ProductStockService>();
        services.AddScoped<IProductImageService, ProductImageService>();
        services.AddScoped<ICartService, CartService>();
        services.AddScoped<ICheckoutPricingService, CheckoutPricingService>();
        // Release candidate: enable new voucher redemption after acceptance.
        // Set false to stop new redemption without disabling replay or cancellation.
        services.AddSingleton(new CheckoutVoucherRollout(true));
        // Free delivery unless the host configures a fee.
        services.AddSingleton(new ShippingPolicy(0m));
        // Online orders are refused until the host connects a payment gateway.
        services.AddSingleton(new OnlinePaymentSettings(false, OnlinePaymentSettings.DefaultHoldTime));
        services.AddScoped<ICheckoutService, CheckoutService>();
        services.AddScoped<IOnlinePaymentSettlementService, OnlinePaymentSettlementService>();
        services.AddScoped<IOnlinePaymentService, OnlinePaymentService>();
        services.AddScoped<IPaymentReconciliationService, PaymentReconciliationService>();
        services.AddScoped<IPaymentRefundService, PaymentRefundService>();
        services.AddScoped<IAdminOrderStatusService, AdminOrderStatusService>();
        services.AddScoped<IOrderCancellationService, OrderCancellationService>();
        services.AddScoped<ICodPaymentSettlementService, CodPaymentSettlementService>();
        services.AddScoped<IUserAddressService, UserAddressService>();
        services.AddScoped<IUserProfileService, UserProfileService>();
        services.AddScoped<IAdminVoucherQueryService, AdminVoucherQueryService>();
        services.TryAddSingleton<TimeProvider>(TimeProvider.System);
        services.AddScoped<IVoucherService, VoucherService>();
        services.AddScoped<IVoucherPreviewService, VoucherPreviewService>();
        services.AddScoped<ICustomerVoucherQueryService, CustomerVoucherQueryService>();
        services.AddScoped<IReviewService, ReviewService>();
        services.AddScoped<IReviewQueryService, ReviewQueryService>();

        services.AddScoped<IAdminReviewService, AdminReviewService>();
        services.AddScoped<IAdminReviewQueryService, AdminReviewQueryService>();
        services.AddScoped<INotificationQueryService, NotificationQueryService>();
        services.AddScoped<INotificationCommandService, NotificationCommandService>();
        services.AddScoped<IOutboxDispatcher, OutboxDispatcher>();
        services.AddSingleton<ChatSignals>();
        services.AddScoped<IChatService, ChatService>();

        return services;
    }
}
