import { ModeToggle } from "@/features/components/theme/mode-toggle";

interface AuthLayoutProps {
  children: React.ReactNode;
}

const AuthLayout = ({ children }: AuthLayoutProps) => {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="relative isolate min-h-screen overflow-hidden">
        <div className="relative mx-auto flex min-h-screen max-w-screen-2xl flex-col p-4">
          <div className="flex items-center justify-end pt-2">
            <ModeToggle />
          </div>

          <div className="flex flex-1 flex-col items-center justify-center py-6 md:py-10">
            {children}
          </div>
        </div>
      </div>
    </main>
  );
};

export default AuthLayout;
