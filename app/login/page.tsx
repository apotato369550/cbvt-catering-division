import { LoginBrand } from "@/components/auth/login-brand";
import { LoginForm } from "@/components/auth/login-form";

export default function Login() {
  return (
    <main className="grid min-h-screen place-items-center bg-primary px-6 text-primary-foreground">
      <div className="w-full max-w-md">
        <LoginBrand />

        <LoginForm />
      </div>
    </main>
  );
}
