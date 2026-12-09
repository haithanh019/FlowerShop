import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Badge from "@/components/ui/badge";
import Modal from "@/components/ui/modal";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { notify } from "@/lib/ui/notify";
import { toast } from "sonner";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

// jsdom does not provide reliable top-layer/focus semantics. Exercise those in Playwright.
const prototype = HTMLDialogElement.prototype;
const originals = Object.fromEntries(
  ["showModal", "close"].map((name) => [name, Object.getOwnPropertyDescriptor(prototype, name)]),
);

beforeEach(() => {
  Object.defineProperty(prototype, "showModal", {
    configurable: true,
    value: vi.fn(function () {
      this.setAttribute("open", "");
    }),
  });
  Object.defineProperty(prototype, "close", {
    configurable: true,
    value: vi.fn(function () {
      this.removeAttribute("open");
    }),
  });
  vi.clearAllMocks();
});

afterEach(() => {
  for (const [name, descriptor] of Object.entries(originals)) {
    if (descriptor) Object.defineProperty(prototype, name, descriptor);
    else delete prototype[name];
  }
});

function requestCancel(dialog) {
  const event = new Event("cancel", { cancelable: true });
  fireEvent(dialog, event);
  expect(event.defaultPrevented).toBe(true);
}

const modalProps = { title: "Details", description: "More information" };
const confirmProps = { title: "Remove?", description: "Cannot be undone" };

describe("Modal", () => {
  it("synchronizes the controlled open state with native dialog methods", () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(<Modal {...modalProps} open={false} onOpenChange={onOpenChange} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    rerender(<Modal {...modalProps} open onOpenChange={onOpenChange} />);
    expect(screen.getByRole("dialog", { name: "Details" })).toBeVisible();
    expect(prototype.showModal).toHaveBeenCalledTimes(1);
    rerender(<Modal {...modalProps} open={false} onOpenChange={onOpenChange} />);
    expect(prototype.close).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("exposes an accessible title and description", () => {
    render(
      <Modal {...modalProps} open onOpenChange={vi.fn()}>
        Content
      </Modal>,
    );
    const dialog = screen.getByRole("dialog", { name: "Details" });
    expect(dialog).toHaveAccessibleDescription("More information");
    expect(dialog).toHaveAttribute("aria-modal", "true");
  });

  it("requests close through the button and native cancel event", () => {
    const onOpenChange = vi.fn();
    render(<Modal {...modalProps} open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
    requestCancel(screen.getByRole("dialog"));
    expect(onOpenChange.mock.calls).toEqual([[false], [false]]);
  });
});

describe("ConfirmDialog", () => {
  it("places the safe cancel action first and does not confirm on cancel", () => {
    const onOpenChange = vi.fn();
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        {...confirmProps}
        open
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
        destructive
      />,
    );
    const dialog = screen.getByRole("alertdialog", { name: "Remove?" });
    expect(dialog).toHaveAccessibleDescription("Cannot be undone");
    const buttons = screen.getAllByRole("button");
    expect(buttons[0]).toHaveAccessibleName("Hủy");
    expect(buttons[1]).toHaveClass("bg-danger");
    fireEvent.click(buttons[0]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("calls confirm without automatically closing the controlled dialog", () => {
    const onOpenChange = vi.fn();
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog {...confirmProps} open onOpenChange={onOpenChange} onConfirm={onConfirm} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("blocks both actions and Escape while a mutation is busy", () => {
    const onOpenChange = vi.fn();
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        {...confirmProps}
        open
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
        busy
      />,
    );
    for (const button of screen.getAllByRole("button")) {
      expect(button).toBeDisabled();
      fireEvent.click(button);
    }
    requestCancel(screen.getByRole("alertdialog"));
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe("Badge", () => {
  it("renders a text label with the neutral default", () => {
    render(<Badge>Unknown</Badge>);
    expect(screen.getByText("Unknown")).toHaveClass("bg-background", "text-muted");
  });
  it.each([
    ["primary", "bg-primary", "text-on-primary"],
    ["success", "bg-success-soft", "text-success"],
    ["warning", "bg-warning-soft", "text-warning"],
    ["danger", "bg-danger-soft", "text-danger"],
    ["info", "bg-info-soft", "text-info"],
  ])("applies %s semantic classes", (variant, background, color) => {
    render(
      <Badge variant={variant} className="custom">
        Status
      </Badge>,
    );
    expect(screen.getByText("Status")).toHaveClass(background, color, "custom");
  });
});

describe("notify", () => {
  it.each([
    ["success", "success-soft", "success"],
    ["warning", "warning-soft", "warning"],
    ["error", "danger-soft", "danger"],
    ["info", "info-soft", "info"],
  ])("maps %s to its safe semantic colors", (type, background, foreground) => {
    notify(type, "Localized message", { description: "Hint" });
    expect(toast[type]).toHaveBeenCalledWith("Localized message", {
      description: "Hint",
      style: {
        background: `var(--color-${background})`,
        color: `var(--color-${foreground})`,
        borderColor: `var(--color-${foreground})`,
      },
    });
  });
  it("rejects unknown types and empty messages", () => {
    expect(() => notify("unknown", "Message")).toThrow(TypeError);
    expect(() => notify("success", " ")).toThrow(TypeError);
    expect(toast.success).not.toHaveBeenCalled();
  });
});
