import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Public: the landing page and its catalogue feed. Every other route needs a Clerk session.
// (UI gating is convenience; the real access control lives in convex/.)
const isPublic = createRouteMatcher(["/", "/demo", "/sign-in(.*)", "/api/public-tools"]);

// Signed-out visitors land on our own /sign-in, which sends them back to the page they asked for.
export default clerkMiddleware(async (auth, req) => {
  if (!isPublic(req)) await auth.protect();
}, { signInUrl: "/sign-in" });

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
