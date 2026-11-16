# Angular 13 needs Node 16. Pin Bookworm so apt never uses retired Buster mirrors.
# Node is only used to build the static files; the runtime image contains nginx.
FROM node:16.20.2-bookworm AS build
WORKDIR /usr/src/app
RUN apt-get update && apt-get install -y --no-install-recommends \
  libudev-dev \
  libusb-1.0-0-dev \
  && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run wallet:build

# build the nginx hosting container
FROM nginx:stable-alpine
COPY .docker/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /usr/src/app/dist /usr/share/nginx/html
