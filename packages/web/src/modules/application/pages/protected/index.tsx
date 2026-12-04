import { Navigate } from 'react-router-dom';

// The landing is a separate app, so the dashboard opens straight onto the applications.
const Home = () => <Navigate to='/applications' replace />;

export default Home;
