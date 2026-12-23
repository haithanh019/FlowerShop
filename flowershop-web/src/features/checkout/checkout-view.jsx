"use client";

import { useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import BuyBar from "@/components/common/buy-bar";
import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import FormField from "@/components/forms/form-field";
import Button from "@/components/ui/button";
import ButtonLink from "@/components/ui/button-link";
import Icon from "@/components/ui/icon";
import Input from "@/components/ui/input";
import PageTitle from "@/components/ui/page-title";
import SectionTitle from "@/components/ui/section-title";
import Textarea from "@/components/ui/textarea";
import { PAYMENT_METHOD } from "@/constants/enums";
import { DELIVERY_AREA } from "@/constants/shipping";
import { isDeliverable } from "@/features/addresses/address.schema";
import { useAddresses } from "@/features/addresses/use-addresses";
import CartSkeleton from "@/features/cart/cart-skeleton";
import { useCart } from "@/features/cart/use-cart";
import { isOrderRefused, isOrderUncertain } from "@/features/checkout/checkout-service";
import { checkoutSchema } from "@/features/checkout/checkout.schema";
import OrderSuccess from "@/features/checkout/order-success";
import PaymentMethods from "@/features/checkout/payment-methods";
import PriceSummary from "@/features/checkout/price-summary";
import ShippingAddress from "@/features/checkout/shipping-address";
import { usePlaceOrder, usePreviewVoucher, useQuote } from "@/features/checkout/use-checkout";
import VoucherList from "@/features/checkout/voucher-list";
import ProductThumbnail from "@/features/products/product-thumbnail";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { formatCurrency } from "@/utils/currency";

const FORM_ID = "checkout-form";

function Panel({ id, title, step, className, children }) {
  return (
    <section aria-labelledby={id} className={className}>
      <SectionTitle id={id} className="mb-4 flex items-center gap-3">
        {step && (
          <span
            aria-hidden="true"
            className="grid size-8 shrink-0 place-items-center rounded-full bg-primary font-sans text-sm text-on-primary"
          >
            {step}
          </span>
        )}
        {title}
      </SectionTitle>
      {children}
    </section>
  );
}

// Most orders need neither of them, so one line stands for the fields until it is pressed.
function OptionalFields({ icon, label, children }) {
  const [open, setOpen] = useState(false);
  if (open) return <div className="animate-appear py-4">{children}</div>;
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="flex min-h-14 w-full items-center gap-3 text-left text-sm font-medium text-foreground hover:text-primary sm:text-base"
    >
      <Icon name={icon} className="size-5 text-primary" />
      {label}
      <Icon name="chevron" className="ml-auto size-4 text-muted" />
    </button>
  );
}

// The button is in a bar at the bottom of a phone, far from this message. Stable, so it runs once.
function scrollToError(message) {
  message?.scrollIntoView?.({ block: "center" });
}

function CheckoutFields({ accountId, cart, busy, error, onOrder }) {
  const addresses = useAddresses(accountId);
  const preview = usePreviewVoucher(accountId);
  const [chosenId, setChosenId] = useState(null);
  const [quote, setQuote] = useState(null);
  const [chosenMethod, setChosenMethod] = useState(PAYMENT_METHOD.CashOnDelivery);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    trigger,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { note: "", voucherCode: "" },
  });
  const typedCode = useWatch({ control, name: "voucherCode" }).trim().toUpperCase();
  // A quote is only valid for the typed code and for the cart it was calculated from.
  const applied =
    quote?.voucherCode === typedCode && quote.subtotal === cart.subtotal ? quote : null;
  const unavailable = cart.items.some(({ isAvailable }) => !isAvailable);
  const plain = useQuote(accountId, cart.subtotal, !unavailable);
  const price = applied ?? plain.data;
  // The Backend offers only the methods that work for this total.
  const methods = price?.paymentMethods ?? [PAYMENT_METHOD.CashOnDelivery];
  const paymentMethod = methods.includes(chosenMethod)
    ? chosenMethod
    : PAYMENT_METHOD.CashOnDelivery;
  const locked = busy || preview.isPending;
  const deliverable = addresses.data?.filter(isDeliverable) ?? [];
  const address =
    deliverable.find(({ id }) => id === chosenId) ??
    deliverable.find(({ isDefault }) => isDefault) ??
    deliverable[0];

  async function applyVoucher(code) {
    if (locked) return;
    if (!code) {
      setError("voucherCode", { message: "Vui lòng nhập mã giảm giá." });
      return;
    }
    if (!(await trigger("voucherCode"))) return;
    try {
      setQuote(await preview.mutateAsync(code));
    } catch (failure) {
      setError("voucherCode", { message: getSafeErrorMessage(failure) });
    }
  }

  function changeVoucher(code) {
    setValue("voucherCode", code);
    clearErrors("voucherCode");
  }

  async function submit({ note, voucherCode }) {
    if (locked || unavailable || !address || !price) return;
    // Otherwise the order would silently be placed without the discount.
    if (voucherCode && !applied) {
      setError(
        "voucherCode",
        { message: "Hãy bấm “Áp dụng” để kiểm tra mã, hoặc xóa mã này." },
        { shouldFocus: true },
      );
      return;
    }
    const refused = await onOrder({
      shippingAddressId: address.id,
      paymentMethod,
      note: note || null,
      voucherCode: voucherCode || null,
      expectedTotalAmount: price.totalAmount,
    });
    // The amounts on screen may be the reason, so they are asked for again.
    if (!refused) return;
    setQuote(null);
    void plain.refetch();
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-12">
      <div className="grid min-w-0 gap-6 sm:gap-8">
        <Panel id="checkout-address" step={1} title="Địa chỉ nhận hàng">
          <ShippingAddress
            accountId={accountId}
            query={addresses}
            selectedId={address?.id}
            onSelect={setChosenId}
            disabled={busy}
          />
        </Panel>
        <form
          id={FORM_ID}
          noValidate
          onSubmit={(event) => handleSubmit(submit)(event)}
          className="grid min-w-0 gap-4"
        >
          <Panel id="checkout-payment" step={2} title="Cách thanh toán">
            <PaymentMethods
              methods={methods}
              selected={paymentMethod}
              onSelect={setChosenMethod}
              disabled={busy}
            />
          </Panel>
          <div className="divide-y divide-border border-y border-border max-lg:border-b-0">
            <OptionalFields icon="tag" label="Nhập hoặc chọn mã giảm giá">
              <div className="grid gap-4">
                <FormField label="Nhập mã" error={errors.voucherCode?.message}>
                  {(field) => (
                    <div className="flex flex-wrap gap-2">
                      <Input
                        {...register("voucherCode", { onChange: () => clearErrors("voucherCode") })}
                        {...field}
                        autoComplete="off"
                        autoFocus
                        disabled={locked}
                        className="min-w-0 flex-1 basis-40 uppercase"
                        onKeyDown={(event) => {
                          // Enter checks the code here; it must not place the order.
                          if (event.key !== "Enter") return;
                          event.preventDefault();
                          void applyVoucher(typedCode);
                        }}
                      />
                      {applied ? (
                        <Button
                          variant="secondary"
                          disabled={locked}
                          onClick={() => changeVoucher("")}
                        >
                          Bỏ mã
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          loading={preview.isPending}
                          disabled={locked}
                          onClick={() => void applyVoucher(typedCode)}
                        >
                          Áp dụng
                        </Button>
                      )}
                    </div>
                  )}
                </FormField>
                {applied && (
                  <p role="status" className="text-sm font-medium text-success">
                    Đã áp dụng mã {applied.voucherCode}, giảm{" "}
                    {formatCurrency(applied.discountAmount)}.
                  </p>
                )}
                <VoucherList
                  accountId={accountId}
                  disabled={locked}
                  onUse={(code) => {
                    changeVoucher(code);
                    void applyVoucher(code);
                  }}
                />
              </div>
            </OptionalFields>
            <OptionalFields icon="chat" label="Thêm ghi chú cho cửa hàng">
              <FormField label="Ghi chú cho cửa hàng" error={errors.note?.message}>
                {(field) => <Textarea autoFocus {...register("note")} {...field} disabled={busy} />}
              </FormField>
            </OptionalFields>
          </div>
        </form>
      </div>
      <Panel
        id="checkout-summary"
        title="Đơn hàng của bạn"
        className="border-t border-border pt-5 lg:sticky lg:top-24 lg:rounded-panel lg:border lg:p-6"
      >
        <ul className="mb-5 grid gap-4 border-b border-border pb-5 text-sm">
          {cart.items.map((item) => (
            <li key={item.id} className="flex items-center gap-4">
              <div className="w-14 shrink-0">
                <ProductThumbnail url={item.imageUrl} />
              </div>
              <span className="min-w-0 flex-1 wrap-break-word">
                {item.productName} × {item.quantity}
              </span>
              <span className="shrink-0 font-medium">{formatCurrency(item.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <PriceSummary price={price ?? { subtotal: cart.subtotal }} />
        {!price && plain.error && (
          <div role="alert" className="mt-4 rounded-control bg-danger-soft p-3 text-sm text-danger">
            <p>Chưa tính được tổng tiền. {getSafeErrorMessage(plain.error)}</p>
            <Button
              size="sm"
              variant="secondary"
              loading={plain.isFetching}
              onClick={() => void plain.refetch()}
              className="mt-2"
            >
              Tính lại
            </Button>
          </div>
        )}
        {unavailable && (
          <p className="mt-4 rounded-control bg-warning-soft p-3 text-sm text-warning">
            Giỏ hàng có sản phẩm đã ngừng bán hoặc không đủ số lượng. Hãy{" "}
            <Link href="/cart" prefetch={false} className="font-semibold underline">
              sửa giỏ hàng
            </Link>{" "}
            trước khi đặt.
          </p>
        )}
        {error && (
          <p
            role="alert"
            ref={scrollToError}
            className="mt-4 rounded-control bg-danger-soft p-3 text-sm text-danger"
          >
            {getSafeErrorMessage(error)}
          </p>
        )}
        <BuyBar alone label="Tổng thanh toán" amount={price?.totalAmount} className="md:mt-5">
          <Button
            type="submit"
            form={FORM_ID}
            size="lg"
            loading={busy}
            disabled={locked || unavailable || !address || !price}
            className="max-md:min-w-36 md:w-full"
          >
            Đặt hàng
          </Button>
        </BuyBar>
        {addresses.data && !address && (
          <p className="mt-2 text-sm text-muted">
            Hãy thêm địa chỉ nhận hàng trong {DELIVERY_AREA} để đặt hàng.
          </p>
        )}
      </Panel>
    </div>
  );
}

export default function CheckoutView({ accountId }) {
  const query = useCart(accountId);
  const placeOrder = usePlaceOrder(accountId);
  const [busy, setBusy] = useState(false);
  // The form validates asynchronously, so a fast second click gets past the disabled button.
  const sending = useRef(false);
  const [order, setOrder] = useState(null);
  // A request whose result never arrived. Sending exactly the same request again is safe: the
  // Backend returns the existing order for its checkoutRequestId instead of creating another one.
  const [unresolved, setUnresolved] = useState(null);

  // Answers whether the Backend refused the order.
  async function send(request) {
    if (sending.current) return false;
    let refused = false;
    sending.current = true;
    setBusy(true);
    try {
      const result = await placeOrder.mutateAsync(request);
      setOrder({ ...result, paymentMethod: request.paymentMethod });
    } catch (error) {
      if (isOrderUncertain(error)) setUnresolved(request);
      else if (isOrderRefused(error)) {
        refused = true;
        setUnresolved(null);
      }
    }
    sending.current = false;
    setBusy(false);
    return refused;
  }

  function renderContent() {
    if (unresolved) {
      return (
        <section role="alert" className="grid max-w-2xl gap-4">
          <h2 className="text-lg font-semibold text-foreground">Chưa nhận được kết quả đặt hàng</h2>
          <p className="text-sm text-muted">
            Đơn hàng có thể đã được tạo. Vui lòng không đóng trang này. Khi bạn bấm “Kiểm tra lại”,
            hệ thống hiển thị đơn đã tạo, hoặc đặt đơn nếu chưa có, và không tạo đơn thứ hai.
          </p>
          <Button
            loading={busy}
            onClick={() => void send(unresolved)}
            className="justify-self-start"
          >
            Kiểm tra lại
          </Button>
        </section>
      );
    }
    if (query.isPending) {
      return (
        <LoadingState label="Đang tải giỏ hàng...">
          <CartSkeleton />
        </LoadingState>
      );
    }
    if (!query.data) {
      return (
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      );
    }
    if (!query.data.items.length && !busy) {
      return (
        <EmptyState
          icon="cart"
          title="Giỏ hàng trống"
          description="Hãy thêm sản phẩm vào giỏ trước khi đặt hàng."
          action={<ButtonLink href="/products">Xem sản phẩm</ButtonLink>}
        />
      );
    }
    return (
      <CheckoutFields
        accountId={accountId}
        cart={query.data}
        busy={busy}
        error={placeOrder.error}
        onOrder={(values) => send({ checkoutRequestId: crypto.randomUUID(), ...values })}
      />
    );
  }

  if (order) return <OrderSuccess accountId={accountId} order={order} />;
  return (
    <>
      <Link
        href="/cart"
        prefetch={false}
        className="mb-1 inline-flex min-h-11 items-center gap-1 rounded-sm text-sm font-semibold text-primary hover:underline"
      >
        <Icon name="chevron" className="size-4 rotate-180" />
        Giỏ hàng
      </Link>
      <PageTitle className="mb-5">Thanh toán</PageTitle>
      {renderContent()}
    </>
  );
}
