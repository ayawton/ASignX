ALTER TABLE "achievements" ALTER COLUMN "tier" TYPE varchar(20);--> statement-breakpoint
ALTER TABLE "achievements" DROP CONSTRAINT "achievements_tier_valid";--> statement-breakpoint
ALTER TABLE "achievements" ADD CONSTRAINT "achievements_tier_valid" CHECK ("tier" in ('starter','growing','steady','advanced','expert','veteran','elite','mastery','legend','grandmaster'));
