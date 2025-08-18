const WebSocket = require('ws');

/**
 * 🎯 정확한 응답 시간 측정 채팅 성능 테스트
 * 각 메시지에 고유 ID를 부여하여 정확한 RTT 측정
 */
class AccurateResponseTimeTest {
    constructor(config = {}) {
        this.serverUrl = config.serverUrl || 'ws://i13a403.p.ssafy.io:8083';
        this.testResults = {
            match: [],
            watch: []
        };
        this.activeConnections = [];
        this.metrics = this.createEmptyMetrics();
    }

    createEmptyMetrics() {
        return {
            totalConnections: 0,
            successfulConnections: 0,
            failedConnections: 0,
            totalMessagesSent: 0,
            totalMessagesReceived: 0,
            responseTimes: [],
            messageAcks: new Map(), // 메시지 ACK 추적
            lostMessages: 0,
            errors: []
        };
    }

    async runAccurateTest() {
        console.log('🎯 ==========================================');
        console.log('    정확한 응답 시간 측정 채팅 테스트');
        console.log('🎯 ==========================================');
        console.log(`🎯 Target: ${this.serverUrl}`);
        console.log('📊 메시지별 고유 ID 기반 정확한 RTT 측정\n');

        // 1. 매칭 채팅 정확한 응답 시간 테스트
        await this.runAccurateMatchTest();
        
        // 2. 직관 채팅 정확한 응답 시간 테스트  
        await this.runAccurateWatchTest();
        
        // 3. 결과 비교
        this.printAccurateResults();
    }

    async runAccurateMatchTest() {
        console.log('\n🏆 =====================================');
        console.log('    매칭 채팅 정확한 응답 시간 테스트');
        console.log('🏆 =====================================\n');

        const scenarios = [
            { rooms: 5, usersPerRoom: 2, messageCount: 10, interval: 2000, name: '2명방 5개 (10명)' },
            { rooms: 3, usersPerRoom: 4, messageCount: 8, interval: 2500, name: '4명방 3개 (12명)' },
            { rooms: 2, usersPerRoom: 6, messageCount: 6, interval: 3000, name: '6명방 2개 (12명)' },
            { rooms: 1, usersPerRoom: 8, messageCount: 5, interval: 3500, name: '8명방 1개 (8명)' }
        ];

        for (const scenario of scenarios) {
            console.log(`\n📊 매칭 시나리오: ${scenario.name}`);
            console.log(`🏠 채팅방: ${scenario.rooms}개`);
            console.log(`👥 방당 인원: ${scenario.usersPerRoom}명`);
            console.log(`💬 사용자당 메시지: ${scenario.messageCount}개`);
            console.log(`⏱️  메시지 간격: ${scenario.interval}ms`);
            console.log('===============================================');

            const result = await this.runAccurateScenario(scenario, 'match');
            this.testResults.match.push(result);
            
            await this.cleanupAllConnections();
            await this.sleep(3000);
        }
    }

    async runAccurateWatchTest() {
        console.log('\n⚽ =====================================');
        console.log('    직관 채팅 정확한 응답 시간 테스트');
        console.log('⚽ =====================================\n');

        const scenarios = [
            { rooms: 1, usersPerRoom: 20, messageCount: 8, interval: 1500, name: '20명방 1개' },
            { rooms: 1, usersPerRoom: 50, messageCount: 6, interval: 2000, name: '50명방 1개' },
            { rooms: 1, usersPerRoom: 100, messageCount: 4, interval: 3000, name: '100명방 1개' },
            { rooms: 1, usersPerRoom: 150, messageCount: 3, interval: 4000, name: '150명방 1개' }
        ];

        for (const scenario of scenarios) {
            console.log(`\n📊 직관 시나리오: ${scenario.name}`);
            console.log(`🏠 채팅방: ${scenario.rooms}개`);
            console.log(`👥 방당 인원: ${scenario.usersPerRoom}명`);
            console.log(`💬 사용자당 메시지: ${scenario.messageCount}개`);
            console.log(`⏱️  메시지 간격: ${scenario.interval}ms`);
            console.log('===============================================');

            const result = await this.runAccurateScenario(scenario, 'watch');
            this.testResults.watch.push(result);
            
            await this.cleanupAllConnections();
            await this.sleep(3000);
        }
    }

    async runAccurateScenario(scenario, chatType) {
        const startTime = Date.now();
        this.metrics = this.createEmptyMetrics();
        
        try {
            // 연결 생성
            const connectionPromises = [];
            
            for (let roomId = 1; roomId <= scenario.rooms; roomId++) {
                for (let userId = 1; userId <= scenario.usersPerRoom; userId++) {
                    const promise = chatType === 'match' 
                        ? this.createAccurateMatchConnection(roomId, userId)
                        : this.createAccurateWatchConnection(roomId, userId);
                    connectionPromises.push(promise);
                }
            }

            console.log(`🔗 ${scenario.rooms * scenario.usersPerRoom}개 연결 생성 중...`);
            const connections = await Promise.allSettled(connectionPromises);
            const successful = connections.filter(r => r.status === 'fulfilled').map(r => r.value);
            
            console.log(`✅ 연결 성공: ${successful.length}/${connectionPromises.length}`);
            this.metrics.successfulConnections = successful.length;
            this.metrics.failedConnections = connectionPromises.length - successful.length;

            // 정확한 응답 시간 측정을 위한 순차적 메시지 전송
            console.log('💬 정확한 응답 시간 측정을 위한 메시지 전송 시작...');
            await this.sendAccurateMessages(successful, scenario, chatType);

            // 결과 계산
            const endTime = Date.now();
            const duration = (endTime - startTime) / 1000;
            
            return this.calculateAccurateResult(scenario, duration, chatType);

        } catch (error) {
            console.error(`❌ 시나리오 실행 실패: ${error.message}`);
            return null;
        }
    }

    async createAccurateMatchConnection(roomId, userId) {
        return new Promise((resolve, reject) => {
            const timestamp = Date.now();
            const matchId = `match_${roomId}`;
            const sessionToken = `test-accurate-match-${roomId}-${userId}-${timestamp}`;
            const testUrl = `${this.serverUrl}/ws/match-chat?sessionToken=${sessionToken}&matchId=${matchId}`;

            const ws = new WebSocket(testUrl);
            const connectionData = {
                id: `match-${roomId}-${userId}`,
                roomId: roomId,
                userId: userId,
                chatType: 'match',
                ws: ws,
                messagesSent: 0,
                messagesReceived: 0,
                pendingMessages: new Map(), // 전송했지만 아직 응답 안온 메시지들
                responseTimes: []
            };

            const timeout = setTimeout(() => {
                reject(new Error(`매칭 채팅 연결 타임아웃: ${roomId}-${userId}`));
            }, 15000);

            ws.on('open', () => {
                clearTimeout(timeout);
                this.activeConnections.push(connectionData);
                console.log(`✅ 매칭 채팅방 ${roomId} 사용자 ${userId} 연결`);
                resolve(connectionData);
            });

            ws.on('message', (data) => {
                this.handleAccurateMessage(connectionData, data.toString());
            });

            ws.on('error', (error) => {
                clearTimeout(timeout);
                console.error(`❌ 매칭 채팅 연결 오류: ${roomId}-${userId}`, error.message);
                reject(error);
            });

            ws.on('close', () => {
                clearTimeout(timeout);
                console.log(`🔌 매칭 채팅방 ${roomId} 사용자 ${userId} 연결 종료`);
            });
        });
    }

    async createAccurateWatchConnection(roomId, userId) {
        return new Promise((resolve, reject) => {
            const timestamp = Date.now();
            const sessionToken = `test-accurate-watch-${roomId}-${userId}-${timestamp}`;
            const gameId = roomId;
            const teamId = userId % 2 === 0 ? 1 : 2;
            const testUrl = `${this.serverUrl}/ws/watch-chat?sessionToken=${sessionToken}&gameId=${gameId}&teamId=${teamId}`;

            const ws = new WebSocket(testUrl);
            const connectionData = {
                id: `watch-${roomId}-${userId}`,
                roomId: roomId,
                userId: userId,
                chatType: 'watch',
                ws: ws,
                messagesSent: 0,
                messagesReceived: 0,
                pendingMessages: new Map(),
                responseTimes: []
            };

            const timeout = setTimeout(() => {
                reject(new Error(`직관 채팅 연결 타임아웃: ${roomId}-${userId}`));
            }, 15000);

            ws.on('open', () => {
                clearTimeout(timeout);
                this.activeConnections.push(connectionData);
                console.log(`✅ 직관 채팅방 ${roomId} 사용자 ${userId} 연결`);
                resolve(connectionData);
            });

            ws.on('message', (data) => {
                this.handleAccurateMessage(connectionData, data.toString());
            });

            ws.on('error', (error) => {
                clearTimeout(timeout);
                console.error(`❌ 직관 채팅 연결 오류: ${roomId}-${userId}`, error.message);
                reject(error);
            });

            ws.on('close', () => {
                clearTimeout(timeout);
                console.log(`🔌 직관 채팅방 ${roomId} 사용자 ${userId} 연결 종료`);
            });
        });
    }

    handleAccurateMessage(connectionData, messageData) {
        connectionData.messagesReceived++;
        this.metrics.totalMessagesReceived++;

        try {
            // 메시지에서 ID 추출 시도
            const match = messageData.match(/\[MSG-ID:([^\]]+)\]/);
            if (match) {
                const messageId = match[1];
                const sendTime = connectionData.pendingMessages.get(messageId);
                
                if (sendTime) {
                    const responseTime = Date.now() - sendTime;
                    connectionData.responseTimes.push(responseTime);
                    this.metrics.responseTimes.push(responseTime);
                    connectionData.pendingMessages.delete(messageId);
                    
                    console.log(`📨 [${connectionData.id}] 응답시간: ${responseTime}ms (ID: ${messageId})`);
                } else {
                    // 다른 사용자가 보낸 메시지 (정상)
                    console.log(`📥 [${connectionData.id}] 다른 사용자 메시지 수신`);
                }
            }
        } catch (error) {
            // 메시지 파싱 실패 시 일반 메시지로 처리
            console.log(`📥 [${connectionData.id}] 일반 메시지 수신`);
        }
    }

    async sendAccurateMessages(connections, scenario, chatType) {
        const messagePromises = [];

        for (const connection of connections) {
            const promise = this.sendMessagesForConnection(connection, scenario, chatType);
            messagePromises.push(promise);
        }

        await Promise.allSettled(messagePromises);
        
        // 모든 응답 대기 (최대 10초)
        console.log('⏳ 남은 응답 대기 중...');
        await this.sleep(10000);
        
        // 응답 오지 않은 메시지들을 lost로 처리
        connections.forEach(conn => {
            this.metrics.lostMessages += conn.pendingMessages.size;
            conn.pendingMessages.clear();
        });
    }

    async sendMessagesForConnection(connection, scenario, chatType) {
        const messages = this.getTestMessages(chatType);
        
        for (let i = 0; i < scenario.messageCount; i++) {
            if (connection.ws.readyState !== WebSocket.OPEN) {
                break;
            }

            try {
                const messageId = `${connection.id}-${i}-${Date.now()}`;
                const baseMessage = messages[i % messages.length];
                const fullMessage = `${baseMessage} [MSG-ID:${messageId}]`;
                
                const sendTime = Date.now();
                connection.pendingMessages.set(messageId, sendTime);
                
                connection.ws.send(fullMessage);
                connection.messagesSent++;
                this.metrics.totalMessagesSent++;
                
                console.log(`📤 [${connection.id}] 메시지 전송: ${messageId}`);
                
                // 다음 메시지까지 대기
                await this.sleep(scenario.interval);
                
            } catch (error) {
                console.error(`❌ 메시지 전송 실패: ${connection.id}`, error.message);
                this.metrics.errors.push(error.message);
                break;
            }
        }
    }

    getTestMessages(chatType) {
        if (chatType === 'match') {
            return [
                '안녕하세요!',
                '좋은 매칭이네요',
                '승률 어떠세요?',
                '재밌게 해요',
                '화이팅!',
                'gg well played',
                '다음에도 만나요',
                '팁 좀 알려주세요',
                '실력 좋으시네요',
                '즐거웠습니다'
            ];
        } else {
            return [
                '⚽ 골!!!',
                '🔥 응원합니다!',
                '좋은 플레이!',
                '우리팀 화이팅!',
                '잘했어요!',
                '아쉽네요 ㅠㅠ',
                'GG',
                '최고의 경기!',
                '감동이에요',
                '다음 경기도 화이팅!'
            ];
        }
    }

    calculateAccurateResult(scenario, duration, chatType) {
        const validResponseTimes = this.metrics.responseTimes.filter(rt => rt > 0 && rt < 30000); // 30초 이하만
        const avgResponseTime = validResponseTimes.length > 0 
            ? validResponseTimes.reduce((a, b) => a + b, 0) / validResponseTimes.length 
            : 0;

        const minResponseTime = validResponseTimes.length > 0 ? Math.min(...validResponseTimes) : 0;
        const maxResponseTime = validResponseTimes.length > 0 ? Math.max(...validResponseTimes) : 0;

        // 95th percentile 계산
        const sortedTimes = validResponseTimes.sort((a, b) => a - b);
        const p95Index = Math.floor(sortedTimes.length * 0.95);
        const p95ResponseTime = sortedTimes.length > 0 ? sortedTimes[p95Index] || 0 : 0;

        const successRate = this.metrics.successfulConnections / 
            (this.metrics.successfulConnections + this.metrics.failedConnections) * 100;

        const messageDeliveryRate = this.metrics.totalMessagesSent > 0 
            ? ((this.metrics.totalMessagesSent - this.metrics.lostMessages) / this.metrics.totalMessagesSent * 100) 
            : 0;

        const result = {
            name: scenario.name,
            chatType: chatType,
            totalUsers: scenario.rooms * scenario.usersPerRoom,
            duration: duration,
            successfulConnections: this.metrics.successfulConnections,
            totalMessagesSent: this.metrics.totalMessagesSent,
            totalMessagesReceived: this.metrics.totalMessagesReceived,
            lostMessages: this.metrics.lostMessages,
            avgResponseTime: avgResponseTime.toFixed(2),
            minResponseTime: minResponseTime,
            maxResponseTime: maxResponseTime,
            p95ResponseTime: p95ResponseTime,
            successRate: successRate.toFixed(1),
            messageDeliveryRate: messageDeliveryRate.toFixed(1),
            validMeasurements: validResponseTimes.length,
            errors: this.metrics.errors.length
        };

        this.printScenarioResult(result);
        return result;
    }

    printScenarioResult(result) {
        console.log('\n📊 정확한 측정 결과:');
        console.log(`👥 총 사용자: ${result.totalUsers}명`);
        console.log(`✅ 연결 성공률: ${result.successRate}%`);
        console.log(`💬 전송 메시지: ${result.totalMessagesSent}개`);
        console.log(`📥 수신 메시지: ${result.totalMessagesReceived}개`);
        console.log(`📨 메시지 전달률: ${result.messageDeliveryRate}%`);
        console.log(`❌ 유실 메시지: ${result.lostMessages}개`);
        console.log(`🎯 유효 측정: ${result.validMeasurements}개`);
        console.log(`⏱️  평균 응답시간: ${result.avgResponseTime}ms`);
        console.log(`🚀 최소 응답시간: ${result.minResponseTime}ms`);
        console.log(`🐌 최대 응답시간: ${result.maxResponseTime}ms`);
        console.log(`📈 95th 백분위: ${result.p95ResponseTime}ms`);
        console.log(`❌ 오류 수: ${result.errors}개`);
    }

    printAccurateResults() {
        console.log('\n🎯 ==========================================');
        console.log('    정확한 응답 시간 측정 비교 결과');
        console.log('🎯 ==========================================\n');

        // 매칭 채팅 결과
        console.log('🏆 매칭 채팅 (Kafka) 정확한 응답 시간:');
        console.log('┌──────────────┬──────┬─────────┬─────────┬─────────┬─────────┐');
        console.log('│   시나리오   │ 인원 │ 평균(ms)│ 최소(ms)│ 최대(ms)│ 95th(ms)│');
        console.log('├──────────────┼──────┼─────────┼─────────┼─────────┼─────────┤');
        
        this.testResults.match.forEach(result => {
            if (result) {
                const name = result.name.padEnd(12);
                const users = result.totalUsers.toString().padStart(4);
                const avg = result.avgResponseTime.padStart(7);
                const min = result.minResponseTime.toString().padStart(7);
                const max = result.maxResponseTime.toString().padStart(7);
                const p95 = result.p95ResponseTime.toString().padStart(7);
                
                console.log(`│ ${name} │ ${users} │ ${avg} │ ${min} │ ${max} │ ${p95} │`);
            }
        });
        console.log('└──────────────┴──────┴─────────┴─────────┴─────────┴─────────┘\n');

        // 직관 채팅 결과
        console.log('⚽ 직관 채팅 (Redis Pub/Sub) 정확한 응답 시간:');
        console.log('┌──────────────┬──────┬─────────┬─────────┬─────────┬─────────┐');
        console.log('│   시나리오   │ 인원 │ 평균(ms)│ 최소(ms)│ 최대(ms)│ 95th(ms)│');
        console.log('├──────────────┼──────┼─────────┼─────────┼─────────┼─────────┤');
        
        this.testResults.watch.forEach(result => {
            if (result) {
                const name = result.name.padEnd(12);
                const users = result.totalUsers.toString().padStart(4);
                const avg = result.avgResponseTime.padStart(7);
                const min = result.minResponseTime.toString().padStart(7);
                const max = result.maxResponseTime.toString().padStart(7);
                const p95 = result.p95ResponseTime.toString().padStart(7);
                
                console.log(`│ ${name} │ ${users} │ ${avg} │ ${min} │ ${max} │ ${p95} │`);
            }
        });
        console.log('└──────────────┴──────┴─────────┴─────────┴─────────┴─────────┘\n');

        this.printFinalComparison();
    }

    printFinalComparison() {
        console.log('🔥 최종 비교 분석:');
        
        const matchAvg = this.testResults.match.reduce((sum, r) => sum + parseFloat(r.avgResponseTime), 0) / this.testResults.match.length;
        const watchAvg = this.testResults.watch.reduce((sum, r) => sum + parseFloat(r.avgResponseTime), 0) / this.testResults.watch.length;
        
        console.log(`🏆 매칭 채팅 전체 평균: ${matchAvg.toFixed(2)}ms`);
        console.log(`⚽ 직관 채팅 전체 평균: ${watchAvg.toFixed(2)}ms`);
        
        if (matchAvg < watchAvg) {
            console.log('\n✅ 결론: Kafka (매칭)가 더 안정적인 응답 시간');
        } else {
            console.log('\n✅ 결론: Redis Pub/Sub (직관)가 더 빠른 응답 시간');
        }
        
        console.log('\n🎯 ==========================================');
        console.log('    정확한 응답 시간 측정 테스트 완료');
        console.log('🎯 ==========================================\n');
    }

    async cleanupAllConnections() {
        console.log('🧹 모든 연결 정리 중...');
        
        this.activeConnections.forEach(conn => {
            if (conn.ws.readyState === WebSocket.OPEN) {
                conn.ws.close();
            }
        });
        
        this.activeConnections = [];
        await this.sleep(2000);
        console.log('✅ 연결 정리 완료');
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// 메인 실행
if (require.main === module) {
    console.log('🎯 정확한 응답 시간 측정 채팅 테스트!');
    console.log('📊 메시지별 고유 ID로 정확한 RTT 측정');
    console.log('🔍 Redis Pub/Sub vs Kafka 응답 시간 정밀 비교');
    console.log('⚠️  실제 서버 환경 - 정확한 성능 분석\n');

    const test = new AccurateResponseTimeTest();
    test.runAccurateTest()
        .then(() => {
            console.log('🎉 정확한 응답 시간 측정 완료!');
        })
        .catch((error) => {
            console.error('❌ 테스트 실행 중 오류:', error.message);
        });
}

module.exports = AccurateResponseTimeTest;