import React from 'react'; import {Link} from 'react-router-dom';
export default function NotFound(){return <div className="notFound"><strong>404</strong><h1>Page not found</h1><p>The page you are looking for doesn’t exist.</p><Link className="primaryBtn" to="/app/dashboard">Back to dashboard</Link></div>}
