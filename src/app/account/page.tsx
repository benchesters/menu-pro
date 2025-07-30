import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, type SessionData } from '@/lib/session';
import { getRestaurantHeaderData } from '@/lib/data';
import { CustomerAccountPage } from '@/components/account/CustomerAccountPage';
import { redirect } from 'next/navigation';
import clientPromise from '@/lib/mongodb';

export default async function AccountPage() {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

    if (!session.isLoggedIn || session.role !== 'customer') {
        redirect('/login');
    }
    
    // Fetch the actual user data from the database first
    let userData = null;
    let userRestaurantId = null;
    
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const usersCollection = db.collection('users');
        
        const user = await usersCollection.findOne(
            { 
                $or: [
                    { email: session.username, role: 'customer' },
                    { name: session.username, role: 'customer' }
                ]
            },
            { projection: { password: 0 } } // Don't include password
        );

        if (!user) {
            console.error('User not found in database:', session.username);
            redirect('/login');
        }

        // Get the restaurant ID that was saved when the user signed up
        userRestaurantId = user.restaurantId;
        
        if (!userRestaurantId) {
            console.error('No restaurant ID found for user:', session.username);
            // This shouldn't happen in normal flow, but handle gracefully
            return (
                <div className="flex items-center justify-center h-screen">
                    <div className="text-center">
                        <h1 className="text-2xl font-bold">Account Setup Incomplete</h1>
                        <p className="text-muted-foreground">Please contact support to complete your account setup.</p>
                    </div>
                </div>
            );
        }

        // Transform the user data to match CustomerAccountPage interface
        userData = {
            name: user.name || session.username || '',
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            phoneNumber: user.phoneNumber,
        };
    } catch (error) {
        console.error('Failed to fetch user data:', error);
        redirect('/login');
    }

    // Now fetch the restaurant data for the specific restaurant the user signed up for
    const restaurant = await getRestaurantHeaderData(userRestaurantId);

    if (!restaurant) {
        return (
            <div className="flex items-center justify-center h-screen">
                <div className="text-center">
                    <h1 className="text-2xl font-bold">Restaurant Not Found</h1>
                    <p className="text-muted-foreground">The restaurant you signed up for could not be found. Please contact support.</p>
                </div>
            </div>
        );
    }

    return (
        <CustomerAccountPage 
            user={userData}
        />
    );
}