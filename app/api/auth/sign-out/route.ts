import { createSignOutHandler } from "@/server/modules/access";
import { useCases } from "@/server/composition/composition-root";

export const POST = createSignOutHandler(useCases.signOut);
