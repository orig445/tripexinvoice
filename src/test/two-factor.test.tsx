import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { ProtectedRoute } from "@/components/ProtectedRoute";
const mocks = vi.hoisted(() => ({ assurance: vi.fn(), getUser: vi.fn(), user: { id: "test-user" } as { id: string } | null }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: mocks.user, isLoading: false, isAdmin: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getUser: mocks.getUser, mfa: { getAuthenticatorAssuranceLevel: mocks.assurance } } } }));
function open() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/private"]}><Routes><Route path="/private" element={<ProtectedRoute><p>Protected content</p></ProtectedRoute>} /><Route path="/verify-2fa" element={<p>Second step</p>} /><Route path="/auth" element={<p>Login screen</p>} /></Routes></MemoryRouter></QueryClientProvider>);
}
describe("optional two-factor access", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.user = { id: "test-user" }; mocks.getUser.mockResolvedValue({ data: { user: mocks.user }, error: null }); });
  it("allows accounts without an enrolled authenticator", async () => {
    mocks.assurance.mockResolvedValue({ data: { currentLevel: "aal1", nextLevel: "aal1" }, error: null }); open();
    expect(await screen.findByText("Protected content")).toBeInTheDocument();
  });
  it("blocks password-only sessions when a second factor is enrolled", async () => {
    mocks.assurance.mockResolvedValue({ data: { currentLevel: "aal1", nextLevel: "aal2" }, error: null }); open();
    expect(await screen.findByText("Second step")).toBeInTheDocument(); expect(screen.queryByText("Protected content")).toBeNull();
  });
  it("allows a session after the second factor is verified", async () => {
    mocks.assurance.mockResolvedValue({ data: { currentLevel: "aal2", nextLevel: "aal2" }, error: null }); open();
    expect(await screen.findByText("Protected content")).toBeInTheDocument();
  });
  it("fails closed if the security service is unavailable", async () => {
    mocks.assurance.mockResolvedValue({ data: null, error: new Error("Offline") }); open();
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not verify account security"); expect(screen.queryByText("Protected content")).toBeNull();
  });
  it("does not query MFA for signed-out visitors", async () => {
    mocks.user = null; open(); expect(await screen.findByText("Login screen")).toBeInTheDocument(); expect(mocks.assurance).not.toHaveBeenCalled();
  });
  it("blocks a locally stored session rejected by the auth server", async () => {
    mocks.getUser.mockResolvedValue({ error: new Error("Expired") }); open();
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument()); expect(mocks.assurance).not.toHaveBeenCalled();
  });
});
