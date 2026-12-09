import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Select from "@/components/ui/select";
import Textarea from "@/components/ui/textarea";
import FormField from "@/components/forms/form-field";
import FormPreview from "@/components/common/form-preview";

describe("Button", () => {
  it("defaults to a non-submit native button", () => {
    const onSubmit = vi.fn((event) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button>Open</Button>
      </form>,
    );
    const button = screen.getByRole("button", { name: "Open" });
    expect(button).toHaveAttribute("type", "button");
    fireEvent.click(button);
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it("supports explicit submit", () => {
    const onSubmit = vi.fn((event) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit">Submit</Button>
      </form>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
  it("applies semantic variants, size and extra classes", () => {
    render(
      <Button variant="danger" size="lg" className="w-full">
        Remove
      </Button>,
    );
    expect(screen.getByRole("button")).toHaveClass("bg-danger", "min-h-12", "w-full");
  });
  it("disables clicks while loading and retains an accessible name", () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Saving
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Saving" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
  it("supports native disabled and ref", () => {
    const ref = createRef();
    render(
      <Button ref={ref} disabled>
        Disabled
      </Button>,
    );
    expect(ref.current).toBe(screen.getByRole("button"));
    expect(ref.current).toBeDisabled();
  });
});

describe("native controls", () => {
  it("forwards input name, value, change handler and ref", () => {
    const ref = createRef();
    const onChange = vi.fn();
    render(
      <Input ref={ref} aria-label="Name" name="name" defaultValue="Rose" onChange={onChange} />,
    );
    const input = screen.getByRole("textbox", { name: "Name" });
    expect(ref.current).toBe(input);
    expect(input).toHaveValue("Rose");
    expect(input).toHaveAttribute("name", "name");
    fireEvent.change(input, { target: { value: "Tulip" } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
  it("supports native select options and change events", () => {
    const onChange = vi.fn();
    render(
      <Select aria-label="Occasion" defaultValue="a" onChange={onChange}>
        <option value="a">A</option>
        <option value="b">B</option>
      </Select>,
    );
    const select = screen.getByRole("combobox");
    fireEvent.change(select, { target: { value: "b" } });
    expect(select).toHaveValue("b");
    expect(onChange).toHaveBeenCalledTimes(1);
  });
  it("supports textarea rows, disabled and maxLength", () => {
    render(<Textarea aria-label="Note" rows={3} maxLength={500} disabled />);
    const textarea = screen.getByRole("textbox");
    expect(textarea).toHaveAttribute("rows", "3");
    expect(textarea).toHaveAttribute("maxlength", "500");
    expect(textarea).toBeDisabled();
  });
});

describe("FormField", () => {
  it("connects label, description, error and external description", () => {
    render(
      <>
        <p id="external">External hint</p>
        <FormField
          label="Email"
          id="email"
          required
          description="Hint"
          error="Invalid email"
          describedBy="external"
        >
          {(field) => <Input {...field} type="email" />}
        </FormField>
      </>,
    );
    const input = screen.getByRole("textbox", { name: "Email" });
    expect(input).toBeRequired();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", "external email-description email-error");
    expect(input).toHaveAccessibleDescription("External hint Hint Invalid email");
    expect(screen.getByRole("alert")).toHaveTextContent("Invalid email");
  });
  it("generates distinct ids and omits absent error attributes", () => {
    render(
      <>
        <FormField label="First">{(field) => <Input {...field} />}</FormField>
        <FormField label="Second">{(field) => <Input {...field} />}</FormField>
      </>,
    );
    const first = screen.getByLabelText("First");
    expect(first.id).not.toBe(screen.getByLabelText("Second").id);
    expect(first).not.toHaveAttribute("aria-invalid");
    expect(first).not.toHaveAttribute("aria-describedby");
  });
});

describe("temporary form preview", () => {
  it("reports invalid fields and then accepts valid local data", () => {
    render(<FormPreview />);
    const submit = screen.getByRole("button", { name: "Kiểm tra mẫu" });
    fireEvent.click(submit);
    expect(screen.getAllByRole("alert")).toHaveLength(2);
    fireEvent.change(screen.getByRole("textbox", { name: "Tên" }), { target: { value: "An" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Dịp tặng hoa" }), {
      target: { value: "birthday" },
    });
    fireEvent.click(submit);
    expect(screen.queryAllByRole("alert")).toHaveLength(0);
    expect(screen.getByRole("status")).toHaveTextContent("Dữ liệu hợp lệ");
  });
  it("reset clears validation state", () => {
    render(<FormPreview />);
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra mẫu" }));
    fireEvent.click(screen.getByRole("button", { name: "Làm mới" }));
    expect(screen.queryAllByRole("alert")).toHaveLength(0);
  });
});
