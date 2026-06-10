import { redirect } from "next/navigation";

// Root page redirects directly to the customer shop.
// Vendor/admin access is via the mobile app.
export default function RootPage() {
  redirect("/shop/yht");
}
