import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import CatalogPage from "./pages/CatalogPage";
import Home from "@/pages/Home";
import LoginPage from "@/pages/LoginPage";
import PosPage from "./pages/PosPage";
import UsersPage from "./pages/UsersPage";
import InstitutionPage from "./pages/InstitutionPage";
import ReportsPage from "./pages/ReportsPage";
import ProductAuditPage from "./pages/ProductAuditPage";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/login" component={LoginPage} />
      <Route path="/catalogo" component={CatalogPage} />
      <Route path="/pdv" component={PosPage} />
      <Route path="/usuarios" component={UsersPage} />
      <Route path="/instituicao" component={InstitutionPage} />
      <Route path="/relatorios" component={ReportsPage} />
      <Route path="/auditoria-produtos" component={ProductAuditPage} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
