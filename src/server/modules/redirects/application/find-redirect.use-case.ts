import type { RedirectRepository } from "../domain/redirect-repository";

/** For public pages that found no live slug: where the old path now lives, if anywhere. */
export class FindRedirect {
  constructor(private readonly redirects: RedirectRepository) {}

  async execute(input: { path: string }): Promise<{ toPath: string } | null> {
    const redirect = await this.redirects.findByFromPath(input.path);
    return redirect ? { toPath: redirect.toPath } : null;
  }
}
