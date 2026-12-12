-- Presupuesto por mes por defecto (dic 2026): quien eligió semana o quincena lo hizo por cada cuánto le
-- pagan. Se pasa a mes una sola vez y los montos "por periodo" (apartados en pesos y aportaciones
-- elegidas a metas) se convierten para que digan lo mismo: $500 a la semana = $2,167 al mes.
UPDATE `buckets` SET `amount_cents` = CAST(ROUND(`amount_cents` * (CASE (SELECT `budget_period` FROM `settings` WHERE `id` = 1) WHEN 'weekly' THEN 52.0 WHEN 'semimonthly' THEN 24.0 ELSE 12.0 END) / 12.0) AS INTEGER) WHERE `amount_cents` IS NOT NULL;
--> statement-breakpoint
UPDATE `goals` SET `contribution_cents` = CAST(ROUND(`contribution_cents` * (CASE (SELECT `budget_period` FROM `settings` WHERE `id` = 1) WHEN 'weekly' THEN 52.0 WHEN 'semimonthly' THEN 24.0 ELSE 12.0 END) / 12.0) AS INTEGER) WHERE `contribution_cents` IS NOT NULL;
--> statement-breakpoint
UPDATE `settings` SET `budget_period` = 'monthly';
