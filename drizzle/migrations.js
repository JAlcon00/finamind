// This file is required for Expo/React Native SQLite migrations - https://orm.drizzle.team/quick-sqlite/expo

import journal from './meta/_journal.json';
import m0000 from './0000_init.sql';
import m0001 from './0001_msi_plans.sql';
import m0002 from './0002_goal_contribution.sql';
import m0003 from './0003_category_bucket.sql';
import m0004 from './0004_card_look.sql';
import m0005 from './0005_bucket_amount.sql';
import m0006 from './0006_account_links.sql';
import m0007 from './0007_card_rate.sql';
import m0008 from './0008_debt_source.sql';
import m0009 from './0009_loans.sql';
import m0010 from './0010_achievements.sql';
import m0011 from './0011_income_changes.sql';
import m0012 from './0012_no_spend_days.sql';
import m0013 from './0013_goal_yield.sql';
import m0014 from './0014_card_balance_as_of.sql';
import m0015 from './0015_transfers.sql';
import m0016 from './0016_monthly_budget.sql';
import m0017 from './0017_period_start_day.sql';

  export default {
    journal,
    migrations: {
      m0000,
m0001,
m0002,
m0003,
m0004,
m0005,
m0006,
m0007,
m0008,
m0009,
m0010,
m0011,
m0012,
m0013,
m0014,
m0015,
m0016,
m0017
    }
  }
  