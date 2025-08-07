import { getRestaurantData } from '@/lib/data';
import { Storefront } from '@/components/storefront/Storefront';
import type { Metadata } from 'next';
import { getIronSession } from 'iron-session';
import { sessionOptions, type SessionData } from '@/lib/session';
import { cookies } from 'next/headers';

export async function generateMetadata({ params }: { params: { restaurantId: string } }): Promise<Metadata> {
  const restaurantId = parseInt(params.restaurantId);
  const restaurant = await getRestaurantData(restaurantId);
  if (!restaurant) {
    return { title: 'Menu Not Found' };
  }
  return {
    title: `${restaurant.restaurant_name} - Menu`,
    description: `Browse the menu for ${restaurant.restaurant_name}`,
  };
}

export default async function PublicMenuPage({ params }: { params: { restaurantId: string } }) {
  const restaurantId = parseInt(params.restaurantId);
  const session = await getIronSession<SessionData>(await cookies(), sessionOptions);

  if (isNaN(restaurantId)) {
    return (
        <div className="flex items-center justify-center h-screen">
            <div className="text-center">
                <h1 className="text-2xl font-bold">Invalid Restaurant ID</h1>
                <p className="text-muted-foreground">The provided ID is not a valid number.</p>
            </div>
        </div>
    );
  }

  const restaurant = await getRestaurantData(restaurantId, { includeMenu: true, includeChoiceGroups: true });

  if (!restaurant) {
     return (
        <div className="flex items-center justify-center h-screen">
            <div className="text-center">
                <h1 className="text-2xl font-bold">Restaurant Not Found</h1>
                <p className="text-muted-foreground">Could not find a menu for this restaurant.</p>
            </div>
        </div>
    );
  }

// Customer restaurant validation - ensure customers can only view their assigned restaurant
if (session?.isLoggedIn && session.role === 'customer') {
  const { default: clientPromise } = await import('@/lib/mongodb');
  const mongo = await clientPromise;
  const db = mongo.db('Deegwa');
  const usersCollection = db.collection('users');
  
  const user = await usersCollection.findOne({ 
    email: session.username, 
    role: 'customer' 
  });
  
  if (user && user.restaurantId && user.restaurantId !== restaurantId) {
    // Redirect to their assigned restaurant
    const { redirect } = await import('next/navigation');
    redirect(`/${user.restaurantId}`);
  }
}

  const isPubliclyVisible = !!restaurant.clientDetails?.isLive && !!restaurant.clientDetails?.isApproved;
  
  if (!isPubliclyVisible) {
      return (
        <div className="flex items-center justify-center h-screen bg-muted">
            <div className="text-center p-8 bg-card rounded-lg shadow-md">
                <h1 className="text-2xl font-bold text-card-foreground">Menu Not Available</h1>
                <p className="text-muted-foreground mt-2">This restaurant's menu is not currently public.</p>
            </div>
        </div>
    );
  }

  // We parse and stringify to ensure only serializable data is passed to the client component.
  return (
    <Storefront 
      restaurant={JSON.parse(JSON.stringify(restaurant))} 
      session={JSON.parse(JSON.stringify(session))}
      restaurantId={restaurantId}
    />
  );
}