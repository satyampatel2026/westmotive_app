import { Image } from 'react-native';

const icons = {
  home:require('../../assets/fleet/home.png'),
  vehicles:require('../../assets/fleet/vehicles.png'),
  drivers:require('../../assets/fleet/drivers.png'),
  services:require('../../assets/fleet/services.png'),
  profile:require('../../assets/fleet/profile.png'),
  trips:require('../../assets/fleet/trips.png'),
  arrow:require('../../assets/fleet/arrow.png'),
};

export type IconName = keyof typeof icons;

export default function FleetIcon({name,color,size=22}:{name:IconName;color:string;size?:number}) {
  return <Image accessible={false} source={icons[name]} style={{width:size,height:size,tintColor:color}} />;
}
