import { View, Text, StyleSheet } from 'react-native';
import type { Vehicle } from '../types/vehicle';

type VehicleCardProps = {
  vehicle: Vehicle;
};

export default function VehicleCard({vehicle,}: VehicleCardProps) {

  return (
    <View style={styles.card}>

      <Text style={styles.vehicleNumber}>
        {vehicle.vehicle_number}
      </Text>

      <Text style={styles.model}>
        {vehicle.brand} {vehicle.model}
      </Text>

      <Text style={styles.vehicleType}>
        {vehicle.vehicle_type}
      </Text>

      <Text style={styles.status}>
        {vehicle.status}
      </Text>

    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: 16,
    gap: 8,
    elevation: 3,
  },

  vehicleNumber: {
    fontSize: 20,
    fontWeight: '700',
    color: '#142B23',
  },

  model: {
    fontSize: 16,
    fontWeight: '500',
    color: '#374151',
  },

  vehicleType: {
    fontSize: 14,
    color: '#6B7280',
  },

  status: {
    backgroundColor: '#E5F2EB',
    color: '#176247',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    alignSelf: 'flex-start',
    textTransform: 'capitalize',
    fontWeight: '600',
  },
});