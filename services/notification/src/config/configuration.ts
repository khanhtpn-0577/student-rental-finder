export default () => ({
  port: parseInt(process.env.PORT, 10) || 3007,
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || '',
    name: process.env.DB_NAME || 'rental_db',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'secret',
  },
  email: {
    sendgridApiKey: process.env.SENDGRID_API_KEY || '',
    smtpHost: process.env.SMTP_HOST || 'localhost',
    smtpPort: parseInt(process.env.SMTP_PORT, 10) || 1025,
    fromAddress:
      process.env.EMAIL_FROM_ADDRESS || 'no-reply@student-rental-finder.com',
    fromName: process.env.EMAIL_FROM_NAME || 'Student Rental Finder',
  },
});
