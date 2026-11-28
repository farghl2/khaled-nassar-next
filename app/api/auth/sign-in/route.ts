import { createSignInHandler } from "@/server/modules/access";
import { useCases } from "@/server/composition/composition-root";

export const POST = createSignInHandler(useCases.signIn);
