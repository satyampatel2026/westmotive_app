import { Tabs } from 'expo-router';
import FleetIcon from '../../components/FleetIcon';

const tabs = [
  ['index','Home','home'],
  ['vehicles','Vehicles','vehicles'],
  ['drivers','Drivers','drivers'],
  ['services','Services','services'],
  ['profile','Profile','profile'],
] as const;

export default function TabLayout() {
  return (
    <Tabs screenOptions={{
      headerShown:false,
      tabBarActiveTintColor:'#126349',
      tabBarInactiveTintColor:'#62756E',
      tabBarStyle:{backgroundColor:'#FFFFFF',borderTopColor:'#DCE7E1',paddingTop:4},
      tabBarLabelStyle:{fontSize:11,fontWeight:'600'},
    }}>
      {tabs.map(([route,title,icon]) => (
        <Tabs.Screen key={route} name={route} options={{
          title,
          tabBarIcon:({color})=><FleetIcon name={icon} color={typeof color==='string'?color:'#126349'} size={23}/>,
        }}/>
      ))}
    </Tabs>
  );
}

