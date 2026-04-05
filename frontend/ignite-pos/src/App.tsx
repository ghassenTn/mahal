import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { useCanCreate } from "@/hooks/use-subscription";
import { SubscriptionPaywall } from "@/components/SubscriptionPaywall";
import { Loader2 } from "lucide-react";
import Index from "./pages/Index";
import AuthPage from "./pages/AuthPage";
import WorkspaceLayout from "./pages/workspace/WorkspaceLayout";
import OverviewPage from "./pages/workspace/OverviewPage";
import UsersPage from "./pages/workspace/UsersPage";
import BillingPage from "./pages/workspace/BillingPage";
import WorkspaceSettingsPage from "./pages/workspace/SettingsPage";
import NotFound from "./pages/NotFound";
import LandingPage from "./pages/LandingPage";

const queryClient = new QueryClient();

/**
 * Wrapper that redirects unauthenticated users to /login.
 * Also displays the subscription paywall when the trial has expired.
 */
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center" style={{ background: "hsl(var(--background))" }}>
        <div className="flex flex-col items-center gap-4">
          <Loader2 size={32} className="animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">Chargement...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const status = user?.subscription_status;
  const showPaywall = status === "expired" || status === "frozen";

  return (
    <>
      {children}
      {showPaywall && <SubscriptionPaywall subscriptionStatus={status} />}
    </>
  );
}

/**
 * Wrapper that redirects authenticated users away from auth pages.
 * Owners → /workspace, Cashiers → / (POS)
 */
function GuestRoute({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center" style={{ background: "hsl(var(--background))" }}>
        <div className="flex flex-col items-center gap-4">
          <Loader2 size={32} className="animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">Chargement...</span>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    const dest = user?.role === "cashier" ? "/pos" : "/workspace";
    return <Navigate to={dest} replace />;
  }

  return <>{children}</>;
}

/**
 * Wrapper that only allows owner/admin roles to access workspace.
 * Cashiers are redirected to the POS screen.
 * Also displays the subscription paywall when the trial has expired.
 */
function OwnerRoute({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center" style={{ background: "hsl(var(--background))" }}>
        <div className="flex flex-col items-center gap-4">
          <Loader2 size={32} className="animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">Chargement...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Cashiers cannot access workspace routes
  if (user?.role === "cashier") {
    return <Navigate to="/pos" replace />;
  }

  const status = user?.subscription_status;
  const showPaywall = status === "expired" || status === "frozen";

  return (
    <>
      {children}
      {showPaywall && <SubscriptionPaywall subscriptionStatus={status} />}
    </>
  );
}

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<GuestRoute><AuthPage /></GuestRoute>} />
              <Route path="/register" element={<GuestRoute><AuthPage /></GuestRoute>} />
              <Route path="/workspace" element={<OwnerRoute><WorkspaceLayout /></OwnerRoute>}>
                <Route index element={<OverviewPage />} />
                <Route path="users" element={<UsersPage />} />
                <Route path="billing" element={<BillingPage />} />
                <Route path="settings" element={<WorkspaceSettingsPage />} />
              </Route>
              <Route path="/pos" element={<ProtectedRoute><Index /></ProtectedRoute>} />
              <Route path="/" element={navigator.userAgent.toLowerCase().includes('electron') ? <Navigate to="/login" replace /> : <LandingPage />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
