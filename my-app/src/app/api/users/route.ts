import { application } from "@/src/core/application";

export async function GET() {
  return Response.json({
    users: application.userService.listUsers(),
  });
}
