# Switch flag server for Node. Self-contained: dist/ bundles every dependency, so the image holds
# only distroless Node 24, the schemas and the committed build (`pnpm check` keeps dist/ fresh).
# Base: gcr.io/distroless/nodejs24-debian13:nonroot, pinned by the digest of its multi-arch index
# (linux/amd64 and linux/arm64). Refresh the digest deliberately; do not use a floating tag.
FROM gcr.io/distroless/nodejs24-debian13:nonroot@sha256:5fdb66b60fd1637afb585b529db7d4a3c58df77d6deecae93e6fb918844497fe

WORKDIR /app
COPY package.json ./package.json
COPY schema ./schema
COPY dist ./dist

# Runs as the image's non-root user (uid 65532). Secrets come from the environment at run time:
# SWITCH_TOKEN_<PROJECT>_<ENV>, SWITCH_SERVER_TOKEN_<PROJECT>_<ENV>, and for the GitHub source
# SWITCH_GITHUB_REPOSITORY and SWITCH_GITHUB_TOKEN (or SWITCH_GITHUB_APP_ID with SWITCH_GITHUB_APP_PRIVATE_KEY). Mount a snapshot and set SWITCH_SNAPSHOT_FILE
# for the file source.
ENV NODE_ENV=production \
    SWITCH_HOST=0.0.0.0 \
    SWITCH_PORT=8787
EXPOSE 8787
USER 65532:65532
ENTRYPOINT ["/nodejs/bin/node", "/app/dist/compiler/cli.js"]
CMD ["serve"]
