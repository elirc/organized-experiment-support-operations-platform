import { loginSchema } from "@/server/modules/auth/schemas";
import { authService } from "@/server/app-services";
import { setSessionCookie } from "@/server/auth/session";
import { withRouteHandler } from "@/server/api/route-helpers";

export async function POST(request: Request) {
  return withRouteHandler(async () => {
    const json = await request.json();
    const input = loginSchema.parse(json);
    const user = await authService.login(input.email, input.password);

    await setSessionCookie(user);

    return {
      user,
    };
  });
}
