// 테스트 로그에서 네트워크 지연 데이터 추출 및 분석

const networkLatencyData = [
    188.88, 130.38, 236.69, 345.81, 439.53, 535.22, 624.97, 736.67, 833.21, 939.58,
    1030.96, 1153.24, 1240.63, 1343.86, 1456.74, 1547.20, 1636.43, 1756.82, 1849.65, 1935.48,
    2048.90, 2137.25, 2222.88, 2325.69, 2432.10, 2558.15, 2654.11, 2731.94, 2826.77, 2931.85,
    3071.07, 3135.35, 3252.67, 3339.10, 3433.03, 3533.47, 3667.04, 3730.80, 3855.53, 3956.53,
    4025.66, 4161.79, 4265.57, 4327.74, 4432.45, 4532.94, 4632.75, 4739.93
];

// 통계 계산
const avgNetworkLatency = networkLatencyData.reduce((a, b) => a + b, 0) / networkLatencyData.length;
const minNetworkLatency = Math.min(...networkLatencyData);
const maxNetworkLatency = Math.max(...networkLatencyData);

console.log('📊 현재 테스트 결과 (포트 8083):');
console.log('==========================================');
console.log(`🌐 평균 네트워크 지연: ${avgNetworkLatency.toFixed(2)}ms`);
console.log(`🚀 최소 네트워크 지연: ${minNetworkLatency.toFixed(2)}ms`);
console.log(`🐌 최대 네트워크 지연: ${maxNetworkLatency.toFixed(2)}ms`);

console.log('\n📊 이전 테스트 결과:');
console.log('==========================================');
console.log('🌐 평균 네트워크 지연: 4929.00ms');
console.log('🚀 최소 네트워크 지연: 68.34ms');
console.log('🐌 최대 네트워크 지연: 9822.83ms');

console.log('\n📈 성능 비교 분석:');
console.log('==========================================');

const previousAvg = 4929.00;
const previousMin = 68.34;
const previousMax = 9822.83;

const avgImprovement = ((previousAvg - avgNetworkLatency) / previousAvg * 100);
const minChange = ((minNetworkLatency - previousMin) / previousMin * 100);
const maxImprovement = ((previousMax - maxNetworkLatency) / previousMax * 100);

console.log(`🌐 평균 지연 변화: ${avgImprovement > 0 ? '개선' : '악화'} ${Math.abs(avgImprovement).toFixed(1)}%`);
console.log(`   이전: 4929.00ms → 현재: ${avgNetworkLatency.toFixed(2)}ms`);

console.log(`🚀 최소 지연 변화: ${minChange > 0 ? '증가' : '감소'} ${Math.abs(minChange).toFixed(1)}%`);
console.log(`   이전: 68.34ms → 현재: ${minNetworkLatency.toFixed(2)}ms`);

console.log(`🐌 최대 지연 변화: ${maxImprovement > 0 ? '개선' : '악화'} ${Math.abs(maxImprovement).toFixed(1)}%`);
console.log(`   이전: 9822.83ms → 현재: ${maxNetworkLatency.toFixed(2)}ms`);

console.log('\n🎯 전체 평가:');
if (avgImprovement > 50) {
    console.log('🏆 대폭 개선됨 - 서버 성능이 크게 향상되었습니다!');
} else if (avgImprovement > 20) {
    console.log('👍 상당히 개선됨 - 서버 성능이 향상되었습니다.');
} else if (avgImprovement > 0) {
    console.log('📈 약간 개선됨 - 서버 성능이 조금 나아졌습니다.');
} else {
    console.log('📉 성능 저하 - 서버 최적화가 필요합니다.');
}