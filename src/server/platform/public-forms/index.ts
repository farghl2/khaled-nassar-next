// The shared public form guard (spec 09 §3.5, §3.6). Spec 09's contact form uses it; spec 10's proofreading
// form and phase 2's questions and email sign-up will too.
export { FormExpiredError, PublicFormGuard, type PublicClient, type SilentDropReason, type SubmissionVerdict } from "./public-form-guard";
export { isPublicForm, PUBLIC_FORMS, type PublicForm } from "./public-forms";
export { countLinks, looksLikeSpam } from "./spam-signals";
