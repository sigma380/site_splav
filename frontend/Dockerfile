FROM nginx:1.27-alpine

# Remove default nginx content
RUN rm -rf /usr/share/nginx/html/*

# Copy your site files
COPY . /usr/share/nginx/html/

# Now the directories exist – set permissions
RUN chmod -R a+rX /usr/share/nginx/html/partners \
    /usr/share/nginx/html/foto

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]