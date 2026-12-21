using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;

namespace FlowerShop.Application.Common.Messaging;

internal static class AccountMails
{
    // The code follows #, a part of the address that browsers never send to a server.
    internal static EmailMessage Create(AccountTokenPurpose purpose, User user, string code, ShopSite site)
        => purpose == AccountTokenPurpose.ResetPassword
            ? MailTemplate.Create(user.Email, user.FullName, "Đặt lại mật khẩu",
                ["Bạn vừa yêu cầu đặt lại mật khẩu FlowerShop. Liên kết dưới đây dùng được một lần trong 30 phút.",
                 "Nếu không phải bạn yêu cầu, hãy bỏ qua mail này. Mật khẩu hiện tại vẫn giữ nguyên."],
                [], "Đặt lại mật khẩu", site.LinkTo($"/reset-password#{code}"))
            : MailTemplate.Create(user.Email, user.FullName, "Xác minh địa chỉ email",
                ["Vui lòng xác nhận đây là email của bạn. Liên kết dưới đây dùng được một lần trong 24 giờ.",
                 $"Nếu bạn không tạo tài khoản {MailTemplate.ShopName}, hãy bỏ qua mail này."],
                [], "Xác minh email", site.LinkTo($"/verify-email#{code}"));
}
