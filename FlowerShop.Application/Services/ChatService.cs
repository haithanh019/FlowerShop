using System.ComponentModel.DataAnnotations;
using FlowerShop.Application.Common.Exceptions;
using FlowerShop.Application.Common.Realtime;
using FlowerShop.Application.DTOs.Chat;
using FlowerShop.Application.Interfaces.Services;
using FlowerShop.Domain.Entities;
using FlowerShop.Domain.Enums;
using FlowerShop.Domain.Interfaces;
using FlowerShop.Domain.Interfaces.Repositories;

namespace FlowerShop.Application.Services;

public sealed class ChatService(
    IChatRepository chat,
    IUnitOfWork unitOfWork,
    ChatSignals signals,
    TimeProvider timeProvider) : IChatService
{
    public async Task<ChatPageDto<ChatMessageDto>> GetMessagesAsync(Guid customerId, int page, int pageSize,
        CancellationToken cancellationToken = default)
    {
        ValidatePage(page, pageSize);
        var (rows, total) = await chat.GetMessagesAsync(customerId, page, pageSize, cancellationToken);
        return ToPage(rows.Select(ToDto), page, pageSize, total);
    }

    public async Task<ChatPageDto<ChatConversationDto>> GetConversationsAsync(Guid? customerId, int page,
        int pageSize, CancellationToken cancellationToken = default)
    {
        ValidatePage(page, pageSize);
        var (rows, total) = await chat.GetConversationsAsync(customerId, page, pageSize, cancellationToken);
        return ToPage(rows.Select(x => new ChatConversationDto(x.Customer.Id, x.Customer.FullName,
            x.Customer.Email, ToDto(x.LastMessage), x.UnreadCount)), page, pageSize, total);
    }

    public async Task<ChatUnreadDto> GetUnreadAsync(Guid? customerId, CancellationToken cancellationToken = default)
    {
        var (messages, customers, latest) = await chat.GetUnreadAsync(customerId, cancellationToken);
        return latest is null
            ? new(0, 0, null, null, null)
            : new(messages, customers, latest.CustomerId, latest.Customer.FullName, ToDto(latest));
    }

    public async Task<ChatMessageDto> SendAsync(Guid customerId, Guid? adminId, SendChatMessageDto dto,
        CancellationToken cancellationToken = default)
    {
        Validator.ValidateObject(dto, new ValidationContext(dto), true);
        if (adminId is not null && await unitOfWork.GetRepository<User>().GetByAsync(
                x => x.Id == customerId && x.Role == UserRole.Customer, cancellationToken: cancellationToken) is null)
            throw new BusinessException(BusinessErrorType.NotFound, "CUSTOMER_NOT_FOUND");

        var message = new ChatMessage
        {
            CustomerId = customerId,
            AdminId = adminId,
            Content = dto.Content!.Trim(),
            CreatedAt = timeProvider.GetUtcNow().UtcDateTime
        };
        await unitOfWork.GetRepository<ChatMessage>().AddAsync(message, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        signals.Publish(customerId);
        return ToDto(message);
    }

    public async Task<ChatReadResultDto> MarkReadAsync(Guid customerId, bool readByShop,
        CancellationToken cancellationToken = default)
        => new(await chat.MarkReadAsync(customerId, readByShop,
            timeProvider.GetUtcNow().UtcDateTime, cancellationToken));

    private static void ValidatePage(int page, int pageSize)
    {
        if (page < 1) throw new ValidationException("PAGE_MUST_BE_POSITIVE");
        if (pageSize is < 1 or > 50) throw new ValidationException("PAGE_SIZE_OUT_OF_RANGE");
        if (((long)page - 1) * pageSize > int.MaxValue) throw new ValidationException("PAGE_OUT_OF_RANGE");
    }

    private static ChatPageDto<T> ToPage<T>(IEnumerable<T> items, int page, int pageSize, int total)
        => new(items.ToArray(), page, pageSize, total, total == 0 ? 0 : 1 + (total - 1) / pageSize);

    // The database returns times without a kind; they are always UTC.
    private static ChatMessageDto ToDto(ChatMessage message) => new(message.Id, message.AdminId is not null,
        message.Content, message.ReadAt is not null, DateTime.SpecifyKind(message.CreatedAt, DateTimeKind.Utc));
}
