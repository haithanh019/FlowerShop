import Link from "next/link";

const discovery = [
  {
    number: "01",
    title: "Tìm theo danh mục",
    description: "Bắt đầu từ các nhóm hoa để thu hẹp lựa chọn theo sở thích của bạn.",
    href: "/categories",
    label: "Duyệt danh mục",
  },
  {
    number: "02",
    title: "Khám phá những sắc hoa",
    description: "Xem các sản phẩm tại cửa hàng và tìm lựa chọn dành cho dịp của bạn.",
    href: "/products",
    label: "Xem sản phẩm",
  },
];

export default function HomeDiscovery() {
  return (
    <section aria-labelledby="discovery-title" className="mt-10 sm:mt-14">
      <p className="text-sm font-semibold tracking-widest text-primary uppercase">Khám phá</p>
      <h2 id="discovery-title" className="mt-2 font-display text-3xl font-semibold text-foreground">
        Tìm bó hoa phù hợp
      </h2>
      <p className="mt-2 max-w-xl text-muted">
        Mỗi món quà bắt đầu bằng một lựa chọn dành riêng cho người nhận.
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {discovery.map(({ number, title, description, href, label }) => (
          <article
            key={href}
            className="flex min-w-0 flex-col items-start rounded-panel border border-border bg-surface p-6 sm:p-8"
          >
            <span aria-hidden="true" className="font-display text-3xl text-primary">
              {number}
            </span>
            <h3 className="mt-4 font-display text-xl font-semibold text-foreground">{title}</h3>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{description}</p>
            <Link
              href={href}
              className="mt-4 inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline"
            >
              {label} <span aria-hidden="true">→</span>
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
