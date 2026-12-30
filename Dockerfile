# 本番イメージ: web/ を静的ビルドし、Bun 1プロセスで API + 静的配信を行う
FROM oven/bun:1 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY src src
COPY web/package.json web/bun.lock ./web/
RUN cd web && bun install --frozen-lockfile
COPY web web
RUN cd web && bun run generate

FROM oven/bun:1
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/src src
COPY --from=build /app/package.json .
COPY --from=build /app/web/.output/public web/.output/public
# 作者プロフィールのディスクキャッシュ書き込み先 (実行ユーザー bun / uid 1000)
RUN mkdir -p /app/.cache && chown -R bun:bun /app
USER bun
EXPOSE 3200
CMD ["bun", "run", "src/server.ts"]
