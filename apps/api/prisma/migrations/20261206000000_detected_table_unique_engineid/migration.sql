-- C1 defense-in-depth: engineId ("Sheet!A1:C10") embeds the sheet name, so it
-- is unique within a sheet. This constraint makes cross-file/cross-tenant
-- ambiguity structurally impossible.
CREATE UNIQUE INDEX "DetectedTable_sheetId_engineId_key" ON "DetectedTable"("sheetId", "engineId");
