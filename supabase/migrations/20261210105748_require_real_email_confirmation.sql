-- Roll out only after guest trials no longer depend on email signup and Auth
-- sends real confirmation mail. See AUTH-REVIEW.md for staging and cutover.
-- Existing accounts and timestamps are intentionally unchanged.
drop trigger if exists auto_confirm_user on auth.users;
