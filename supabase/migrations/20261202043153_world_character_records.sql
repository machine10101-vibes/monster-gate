-- One World 1 record per character per account.
--
-- World 1 used to keep one `characters` row per account. Now every character of an account has its own row:
-- the account's first character keeps the account's id (so existing rows stay where they are) and every other
-- character is saved under an id the world server derives from the account and the character's name
-- (server/persistence/ids.js characterRecordId). Those ids are not auth.users ids, so the rows that point
-- at auth.users must stop requiring one. Nothing else changes: grant_world_reward, inventory_spend and the
-- Exchange functions already work by the row's user_id.

alter table public.characters drop constraint if exists characters_user_id_fkey;
alter table public.world_reward_claims drop constraint if exists world_reward_claims_user_id_fkey;
alter table public.market_listings drop constraint if exists market_listings_seller_id_fkey;
alter table public.market_listings drop constraint if exists market_listings_buyer_id_fkey;
