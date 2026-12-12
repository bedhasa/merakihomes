# Customer Google sign-in

The website uses Google Identity Services for its customer sign-in and registration button. The backend verifies each Google ID token before it creates a session. Google-only accounts have no local password; a matching existing Gmail or Google Workspace account is linked by its verified email.

## Configure the website

1. In Google Cloud Console, create an OAuth client with application type **Web application**.
2. Add each website origin to **Authorized JavaScript origins**, including `http://localhost:3000` for local development and the deployed website origin.
3. Set the same OAuth client ID in the API and website build environment:

   ```env
   GOOGLE_CLIENT_ID=your-web-client-id
   NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-web-client-id
   ```

4. Apply the database migration with `npm run db:migrate:production` for production, or `npm run db:migrate` for the local development database.
5. Rebuild and deploy the website and restart the API.

The OAuth client ID is public configuration. Never put a Google client secret or a token in browser code. Email-and-password sign-up and sign-in remain available when Google is configured.
