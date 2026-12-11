type VercelConfig = {
  framework: 'nextjs' | 'vite';
  installCommand: string;
  buildCommand: string;
  outputDirectory: string;
  rewrites?: Array<{ source: string; destination: string }>;
};

// Both Vercel projects deploy from the repository root. Select the app using
// the project's stable production URL so each Vercel project can keep its own
// build output while sharing this repository.
const productionUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.toLowerCase();
const managementProject = productionUrl === 'meraki-homes-management.vercel.app';

export const config: VercelConfig = managementProject
  ? {
      framework: 'vite',
      installCommand: 'npm install',
      buildCommand: 'npm run build:management',
      outputDirectory: 'management/dist',
      rewrites: [
        {
          source: '/api/:path*',
          destination: ' https://merakihomes-production-3c8dcc12.up.railway.app/api/:path*',
        },
        { source: '/(.*)', destination: '/' },
      ],
    }
  : {
      framework: 'nextjs',
      installCommand: 'npm install',
      buildCommand: 'npm run build:web',
      outputDirectory: 'frontend/.next',
    };
