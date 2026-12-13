import type { BreakingAlert } from "../domain/breaking-alert";

/** How audit entries describe a banner (T-OPS-02). */
export const alertDetails = (alert: BreakingAlert) => ({
  language: alert.props.language,
  articleId: alert.props.articleId,
  liveCoverageId: alert.props.liveCoverageId,
  startsAt: alert.props.startsAt.toISOString(),
  endsAt: alert.props.endsAt.toISOString(),
});
