# Builds the site, then serves the finished files. For local work use `npm start`.
FROM node:18-alpine AS build
WORKDIR /app
# Railway passes these as build arguments; the build writes them into the pages.
ARG REACT_APP_BASE_API_SERVER
ARG REACT_APP_API_URL
ENV REACT_APP_BASE_API_SERVER=$REACT_APP_BASE_API_SERVER REACT_APP_API_URL=$REACT_APP_API_URL
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:18-alpine
WORKDIR /app
RUN npm install -g serve@14
COPY --from=build /app/build ./build
COPY serve.json ./build/serve.json
CMD ["sh", "-c", "exec serve -s build -l tcp://0.0.0.0:${PORT:-3000}"]
