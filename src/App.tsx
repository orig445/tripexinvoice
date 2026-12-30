import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import TwoFactor from "./pages/TwoFactor";
import ResetPassword from "./pages/ResetPassword";
import AdminChatbot from "./pages/AdminChatbot";
import Chat from "./pages/Chat";
import KnowledgeUpload from "./pages/KnowledgeUpload";
import KnowledgeUploadInternal from "./pages/KnowledgeUploadInternal";
import ChatInternal from "./pages/ChatInternal";
import QaDashboard from "./pages/QaDashboard";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/verify-2fa" element={<TwoFactor />} />
            <Route path="/security" element={<ProtectedRoute><TwoFactor setup /></ProtectedRoute>} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Chat />
                </ProtectedRoute>
              }
            />
            <Route
              path="/chat"
              element={
                <ProtectedRoute>
                  <Chat />
                </ProtectedRoute>
              }
            />
            <Route
              path="/knowledge"
              element={
                <ProtectedRoute>
                  <KnowledgeUpload />
                </ProtectedRoute>
              }
            />
            <Route
              path="/knowledge-internal"
              element={
                <ProtectedRoute>
                  <KnowledgeUploadInternal />
                </ProtectedRoute>
              }
            />
            <Route
              path="/chat-internal"
              element={
                <ProtectedRoute>
                  <ChatInternal />
                </ProtectedRoute>
              }
            />
            <Route
              path="/qa"
              element={
                <ProtectedRoute>
                  <QaDashboard />
                </ProtectedRoute>
              }
            />
            <Route

              path="/admin/chatbot"
              element={
                <ProtectedRoute>
                  <AdminChatbot />
                </ProtectedRoute>
              }
            />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route
              path="*"
              element={
                <ProtectedRoute>
                  <NotFound />
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
