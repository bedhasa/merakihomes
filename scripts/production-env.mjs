// Loaded before the API entrypoint so Railway startup never runs migrations.
process.env.NODE_ENV = 'production';
