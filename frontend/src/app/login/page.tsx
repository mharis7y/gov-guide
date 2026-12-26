import { redirect } from "next/navigation";

// Citizen login was removed: citizens use GovGuide without an account.
// Old links to /login go to the admin sign-in, which lives on /admin.
export default function LoginPage() {
  redirect("/admin");
}
