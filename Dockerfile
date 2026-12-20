FROM node:22-bookworm-slim
WORKDIR /app
COPY *.mjs *.html package.json ./
COPY migrations migrations
COPY assets assets
RUN mkdir /data && chown node:node /data
ENV NODE_ENV=production HOST=0.0.0.0 DATA_DIR=/data
USER node
VOLUME ["/data"]
EXPOSE 3000
CMD ["node","server.mjs"]
