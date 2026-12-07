import CustomerHeader from "@/components/layouts/customer-header";

export default function StorefrontLayout({ children }) {
  return (
    <>
      <CustomerHeader />
      {children}
    </>
  );
}
