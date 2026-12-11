# Not yet built or run: Docker is not installed on the development machine.
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

# NEXT_PUBLIC_* values are written into the browser bundle at build time, so they
# must be given here. They are public. Never pass secrets as build arguments.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
RUN npm run build

# Download the embedding model once, so the first upload is not slow.
RUN npm run check:embeddings

ENV PORT=3000 TRUST_PROXY=1
EXPOSE 3000
CMD ["npm", "start"]
