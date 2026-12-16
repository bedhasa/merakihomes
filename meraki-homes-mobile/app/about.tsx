import React from 'react';
import { Text } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { C, Card, Page, Title } from '../src/components/ui';

export default function AboutScreen() {
  return (
    <Page>
      <Title subtitle="Thoughtful home services in Addis Ababa.">About Meraki Services</Title>
      <Card style={{ backgroundColor: C.navy, borderColor: C.gold }}>
        <Text style={{ fontSize: 23, color: C.white, fontWeight: '900' }}>Warm Highland Hospitality</Text>
        <Text style={{ color: '#DAE3EB', fontSize: 13, lineHeight: 20 }}>
          Meraki Services connects households with home service professionals. The app sends service requests to
          the shared Meraki backend for Operations review.
        </Text>
      </Card>
      <Card>
        <Feather name="shield" color={C.gold} size={22} />
        <Text style={{ color: C.navy, fontSize: 14, fontWeight: '900' }}>Careful service matching</Text>
        <Text style={{ color: C.slate, fontSize: 12, lineHeight: 18 }}>
          Specialist eligibility is based on the current verified skills and availability configured in the
          backend.
        </Text>
      </Card>
      <Card>
        <Feather name="heart" color={C.gold} size={22} />
        <Text style={{ color: C.navy, fontSize: 14, fontWeight: '900' }}>Customer approval</Text>
        <Text style={{ color: C.slate, fontSize: 12, lineHeight: 18 }}>
          When a schedule, worker, or price change needs your approval, it is shown in your account.
        </Text>
      </Card>
      <Card>
        <Feather name="clipboard" color={C.gold} size={22} />
        <Text style={{ color: C.navy, fontSize: 14, fontWeight: '900' }}>Clear booking status</Text>
        <Text style={{ color: C.slate, fontSize: 12, lineHeight: 18 }}>
          A request is not an appointment confirmation. Wait for the final status shown in your booking
          history.
        </Text>
      </Card>
    </Page>
  );
}
