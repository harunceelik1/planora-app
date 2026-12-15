-- Sık sorgulanan yabancı anahtarlar için indeksler (PostgreSQL bunları otomatik oluşturmaz).
CREATE INDEX "ProjectMember_projectId_idx" ON "ProjectMember"("projectId");
CREATE INDEX "Issue_sprintId_idx" ON "Issue"("sprintId");
CREATE INDEX "Issue_assigneeId_idx" ON "Issue"("assigneeId");
CREATE INDEX "Sprint_projectId_idx" ON "Sprint"("projectId");
CREATE INDEX "Comment_issueId_idx" ON "Comment"("issueId");
