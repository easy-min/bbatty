const WebSocket = require('ws');

/**
 * 🔥 실제 채팅방 환경 시뮬레이션 성능 테스트
 * - 매칭 채팅: 2-8명 소규모 채팅방 (Kafka)
 * - 직관 채팅: 50-200명 대규모 채팅방 (Redis Pub/Sub)
 */
class RealisticChatPerformanceTest {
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
            errors: [],
            throughputData: []
        };
    }

    async runRealisticTest() {
        console.log('🔥 ==========================================');
        console.log('    실제 채팅방 환경 성능 테스트');
        console.log('🔥 ==========================================');
        console.log(`🎯 Target: ${this.serverUrl}`);
        console.log('📊 실제 사용 패턴 기반 성능 측정\n');

        // 1. 매칭 채팅 테스트 (소규모 채팅방)
        await this.runMatchChatTest();
        
        // 2. 직관 채팅 테스트 (대규모 채팅방)
        await this.runWatchChatTest();
        
        // 3. 결과 비교 분석
        this.printComparisonResults();
    }

    async runMatchChatTest() {
        console.log('\n🏆 =====================================');
        console.log('    매칭 채팅 성능 테스트');
        console.log('    (소규모 채팅방: 2-8명)');
        console.log('🏆 =====================================\n');

        const matchScenarios = [
            { roomCount: 10, usersPerRoom: 2, messagesPerUser: 5, duration: 30, name: '2명 채팅방 10개' },
            { roomCount: 15, usersPerRoom: 4, messagesPerUser: 4, duration: 45, name: '4명 채팅방 15개' },
            { roomCount: 20, usersPerRoom: 6, messagesPerUser: 3, duration: 60, name: '6명 채팅방 20개' },
            { roomCount: 10, usersPerRoom: 8, messagesPerUser: 3, duration: 60, name: '8명 채팅방 10개' }
        ];

        for (const scenario of matchScenarios) {
            console.log(`\n📊 매칭 시나리오: ${scenario.name}`);
            console.log(`🏠 채팅방 수: ${scenario.roomCount}개`);
            console.log(`👥 방당 인원: ${scenario.usersPerRoom}명`);
            console.log(`💬 사용자당 메시지: ${scenario.messagesPerUser}개/분`);
            console.log(`⏱️  테스트 시간: ${scenario.duration}초`);
            console.log('===============================================');

            const result = await this.runMatchScenario(scenario);
            this.testResults.match.push(result);
            
            await this.cleanupAllConnections();
            await this.sleep(5000); // 5초 대기
        }
    }

    async runWatchChatTest() {
        console.log('\n⚽ =====================================');
        console.log('    직관 채팅 성능 테스트');
        console.log('    (대규모 채팅방: 50-200명)');
        console.log('⚽ =====================================\n');

        const watchScenarios = [
            { roomCount: 2, usersPerRoom: 50, messagesPerUser: 2, duration: 30, name: '50명 채팅방 2개' },
            { roomCount: 3, usersPerRoom: 100, messagesPerUser: 2, duration: 45, name: '100명 채팅방 3개' },
            { roomCount: 2, usersPerRoom: 150, messagesPerUser: 1, duration: 60, name: '150명 채팅방 2개' },
            { roomCount: 1, usersPerRoom: 200, messagesPerUser: 1, duration: 60, name: '200명 채팅방 1개' }
        ];

        for (const scenario of watchScenarios) {
            console.log(`\n📊 직관 시나리오: ${scenario.name}`);
            console.log(`🏠 채팅방 수: ${scenario.roomCount}개`);
            console.log(`👥 방당 인원: ${scenario.usersPerRoom}명`);
            console.log(`💬 사용자당 메시지: ${scenario.messagesPerUser}개/분`);
            console.log(`⏱️  테스트 시간: ${scenario.duration}초`);
            console.log('===============================================');

            const result = await this.runWatchScenario(scenario);
            this.testResults.watch.push(result);
            
            await this.cleanupAllConnections();
            await this.sleep(5000); // 5초 대기
        }
    }

    async runMatchScenario(scenario) {
        const startTime = Date.now();
        this.metrics = this.createEmptyMetrics();
        
        try {
            // 각 채팅방별로 사용자 생성
            const connectionPromises = [];
            
            for (let roomId = 1; roomId <= scenario.roomCount; roomId++) {
                for (let userId = 1; userId <= scenario.usersPerRoom; userId++) {
                    const promise = this.createMatchChatConnection(roomId, userId);
                    connectionPromises.push(promise);
                }
            }

            // 모든 연결 대기
            console.log(`🔗 ${scenario.roomCount * scenario.usersPerRoom}개 매칭 채팅 연결 생성 중...`);
            const connections = await Promise.allSettled(connectionPromises);
            const successful = connections.filter(r => r.status === 'fulfilled').map(r => r.value);
            
            console.log(`✅ 연결 성공: ${successful.length}/${connectionPromises.length}`);
            this.metrics.successfulConnections = successful.length;
            this.metrics.failedConnections = connectionPromises.length - successful.length;

            // 메시지 전송 시작
            console.log('💬 실제 채팅 패턴으로 메시지 전송 시작...');
            await this.startRealisticMessaging(successful, scenario, 'match');

            // 테스트 종료
            const endTime = Date.now();
            const duration = (endTime - startTime) / 1000;
            
            return this.calculateScenarioResult(scenario, duration, 'match');

        } catch (error) {
            console.error(`❌ 매칭 시나리오 실행 실패: ${error.message}`);
            return null;
        }
    }

    async runWatchScenario(scenario) {
        const startTime = Date.now();
        this.metrics = this.createEmptyMetrics();
        
        try {
            // 각 채팅방별로 사용자 생성
            const connectionPromises = [];
            
            for (let roomId = 1; roomId <= scenario.roomCount; roomId++) {
                for (let userId = 1; userId <= scenario.usersPerRoom; userId++) {
                    const promise = this.createWatchChatConnection(roomId, userId);
                    connectionPromises.push(promise);
                }
            }

            // 모든 연결 대기
            console.log(`🔗 ${scenario.roomCount * scenario.usersPerRoom}개 직관 채팅 연결 생성 중...`);
            const connections = await Promise.allSettled(connectionPromises);
            const successful = connections.filter(r => r.status === 'fulfilled').map(r => r.value);
            
            console.log(`✅ 연결 성공: ${successful.length}/${connectionPromises.length}`);
            this.metrics.successfulConnections = successful.length;
            this.metrics.failedConnections = connectionPromises.length - successful.length;

            // 메시지 전송 시작
            console.log('💬 실제 채팅 패턴으로 메시지 전송 시작...');
            await this.startRealisticMessaging(successful, scenario, 'watch');

            // 테스트 종료
            const endTime = Date.now();
            const duration = (endTime - startTime) / 1000;
            
            return this.calculateScenarioResult(scenario, duration, 'watch');

        } catch (error) {
            console.error(`❌ 직관 시나리오 실행 실패: ${error.message}`);
            return null;
        }
    }

    async createMatchChatConnection(roomId, userId) {
        return new Promise((resolve, reject) => {
            const timestamp = Date.now();
            const matchId = `match_${roomId}`;
            const sessionToken = `test-match-${roomId}-${userId}-${timestamp}`;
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
                lastMessageTime: 0,
                responseTimeSum: 0,
                responseTimeCount: 0
            };

            const timeout = setTimeout(() => {
                reject(new Error(`매칭 채팅 연결 타임아웃: ${roomId}-${userId}`));
            }, 15000);

            ws.on('open', () => {
                clearTimeout(timeout);
                this.activeConnections.push(connectionData);
                console.log(`✅ 매칭 채팅방 ${roomId} 사용자 ${userId} 연결 완료`);
                resolve(connectionData);
            });

            ws.on('message', (data) => {
                connectionData.messagesReceived++;
                this.metrics.totalMessagesReceived++;
                
                // 응답 시간 계산
                if (connectionData.lastMessageTime > 0) {
                    const responseTime = Date.now() - connectionData.lastMessageTime;
                    connectionData.responseTimeSum += responseTime;
                    connectionData.responseTimeCount++;
                    this.metrics.responseTimes.push(responseTime);
                }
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

    async createWatchChatConnection(roomId, userId) {
        return new Promise((resolve, reject) => {
            const timestamp = Date.now();
            const sessionToken = `test-watch-${roomId}-${userId}-${timestamp}`;
            const gameId = roomId;
            const teamId = roomId % 2 === 0 ? 1 : 2; // 팀 번갈아가며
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
                lastMessageTime: 0,
                responseTimeSum: 0,
                responseTimeCount: 0
            };

            const timeout = setTimeout(() => {
                reject(new Error(`직관 채팅 연결 타임아웃: ${roomId}-${userId}`));
            }, 15000);

            ws.on('open', () => {
                clearTimeout(timeout);
                this.activeConnections.push(connectionData);
                console.log(`✅ 직관 채팅방 ${roomId} 사용자 ${userId} 연결 완료`);
                resolve(connectionData);
            });

            ws.on('message', (data) => {
                connectionData.messagesReceived++;
                this.metrics.totalMessagesReceived++;
                
                // 응답 시간 계산
                if (connectionData.lastMessageTime > 0) {
                    const responseTime = Date.now() - connectionData.lastMessageTime;
                    connectionData.responseTimeSum += responseTime;
                    connectionData.responseTimeCount++;
                    this.metrics.responseTimes.push(responseTime);
                }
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

    async startRealisticMessaging(connections, scenario, chatType) {
        const messagesPerMinute = scenario.messagesPerUser;
        const intervalMs = 60000 / messagesPerMinute; // 분당 메시지를 밀리초 간격으로 변환
        const testDurationMs = scenario.duration * 1000;
        const endTime = Date.now() + testDurationMs;

        // 각 사용자별로 독립적인 메시지 전송 스케줄
        const messagingPromises = connections.map(conn => {
            return this.sendMessagesForUser(conn, intervalMs, endTime, chatType);
        });

        // 모든 사용자의 메시지 전송 완료까지 대기
        await Promise.allSettled(messagingPromises);
        
        console.log('✅ 모든 사용자 메시지 전송 완료');
    }

    async sendMessagesForUser(connection, intervalMs, endTime, chatType) {
        const messages = this.getRealisticMessages(chatType);
        let messageIndex = 0;

        while (Date.now() < endTime && connection.ws.readyState === WebSocket.OPEN) {
            try {
                const message = messages[messageIndex % messages.length];
                const fullMessage = `${message} [${connection.id}:${connection.messagesSent}]`;
                
                connection.lastMessageTime = Date.now();
                connection.ws.send(fullMessage);
                connection.messagesSent++;
                this.metrics.totalMessagesSent++;
                messageIndex++;

                // 다음 메시지까지 대기 (약간의 랜덤성 추가)
                const randomDelay = intervalMs + (Math.random() - 0.5) * intervalMs * 0.3;
                await this.sleep(Math.max(1000, randomDelay));

            } catch (error) {
                console.error(`❌ 메시지 전송 실패: ${connection.id}`, error.message);
                this.metrics.errors.push(error.message);
                break;
            }
        }
    }

    getRealisticMessages(chatType) {
        if (chatType === 'match') {
            return [
                '안녕하세요!',
                '좋은 매칭이네요',
                '승률 어떠세요?',
                '재밌게 해요~',
                '화이팅!',
                'gg',
                '다음에도 만나요',
                '실력 좋으시네요',
                '팁 있으시면 알려주세요',
                '즐거운 시간이었어요'
            ];
        } else {
            return [
                '⚽ 골!!!',
                '🔥 응원해요!',
                '좋은 플레이!',
                '우리팀 화이팅!',
                '잘했어요',
                '아쉽네요 ㅠㅠ',
                'GG',
                '다음 기회에!',
                '최고의 경기!',
                '감동적이에요'
            ];
        }
    }

    calculateScenarioResult(scenario, duration, chatType) {
        const avgResponseTime = this.metrics.responseTimes.length > 0 
            ? this.metrics.responseTimes.reduce((a, b) => a + b, 0) / this.metrics.responseTimes.length 
            : 0;

        const successRate = this.metrics.successfulConnections / 
            (this.metrics.successfulConnections + this.metrics.failedConnections) * 100;

        const result = {
            name: scenario.name,
            chatType: chatType,
            roomCount: scenario.roomCount,
            usersPerRoom: scenario.usersPerRoom,
            totalUsers: scenario.roomCount * scenario.usersPerRoom,
            duration: duration,
            successfulConnections: this.metrics.successfulConnections,
            failedConnections: this.metrics.failedConnections,
            totalMessagesSent: this.metrics.totalMessagesSent,
            totalMessagesReceived: this.metrics.totalMessagesReceived,
            messagesPerSecond: (this.metrics.totalMessagesSent / duration).toFixed(2),
            avgResponseTime: avgResponseTime.toFixed(2),
            successRate: successRate.toFixed(1),
            errors: this.metrics.errors.length
        };

        this.printScenarioResult(result);
        return result;
    }

    printScenarioResult(result) {
        console.log('\n📊 시나리오 결과:');
        console.log(`🏠 채팅방 수: ${result.roomCount}개`);
        console.log(`👥 총 사용자: ${result.totalUsers}명`);
        console.log(`✅ 연결 성공률: ${result.successRate}%`);
        console.log(`💬 총 메시지 전송: ${result.totalMessagesSent}개`);
        console.log(`📥 총 메시지 수신: ${result.totalMessagesReceived}개`);
        console.log(`📈 초당 메시지: ${result.messagesPerSecond}개/초`);
        console.log(`⏱️  평균 응답시간: ${result.avgResponseTime}ms`);
        console.log(`❌ 오류 수: ${result.errors}개`);
        
        // 메시지 전달 효율성
        const deliveryRate = result.totalMessagesSent > 0 
            ? (result.totalMessagesReceived / result.totalMessagesSent * 100).toFixed(1)
            : 0;
        console.log(`📨 메시지 전달률: ${deliveryRate}%`);
    }

    printComparisonResults() {
        console.log('\n🏆 ==========================================');
        console.log('    매칭 vs 직관 채팅 성능 비교 결과');
        console.log('🏆 ==========================================\n');

        // 매칭 채팅 요약
        console.log('📊 매칭 채팅 (Kafka) 결과:');
        console.log('┌────────────────┬──────┬──────┬───────┬──────────┬──────────┬────────────┐');
        console.log('│    시나리오    │ 방수 │ 인원 │ 성공률│ 전송/초  │ 수신/초  │ 응답시간   │');
        console.log('├────────────────┼──────┼──────┼───────┼──────────┼──────────┼────────────┤');
        
        this.testResults.match.forEach(result => {
            if (result) {
                const name = result.name.padEnd(14);
                const rooms = result.roomCount.toString().padStart(4);
                const users = result.usersPerRoom.toString().padStart(4);
                const success = (result.successRate + '%').padStart(5);
                const sent = result.messagesPerSecond.padStart(8);
                const received = (result.totalMessagesReceived / result.duration).toFixed(2).padStart(8);
                const response = (result.avgResponseTime + 'ms').padStart(10);
                
                console.log(`│ ${name} │ ${rooms} │ ${users} │ ${success} │ ${sent} │ ${received} │ ${response} │`);
            }
        });
        console.log('└────────────────┴──────┴──────┴───────┴──────────┴──────────┴────────────┘\n');

        // 직관 채팅 요약
        console.log('📊 직관 채팅 (Redis Pub/Sub) 결과:');
        console.log('┌────────────────┬──────┬──────┬───────┬──────────┬──────────┬────────────┐');
        console.log('│    시나리오    │ 방수 │ 인원 │ 성공률│ 전송/초  │ 수신/초  │ 응답시간   │');
        console.log('├────────────────┼──────┼──────┼───────┼──────────┼──────────┼────────────┤');
        
        this.testResults.watch.forEach(result => {
            if (result) {
                const name = result.name.padEnd(14);
                const rooms = result.roomCount.toString().padStart(4);
                const users = result.usersPerRoom.toString().padStart(4);
                const success = (result.successRate + '%').padStart(5);
                const sent = result.messagesPerSecond.padStart(8);
                const received = (result.totalMessagesReceived / result.duration).toFixed(2).padStart(8);
                const response = (result.avgResponseTime + 'ms').padStart(10);
                
                console.log(`│ ${name} │ ${rooms} │ ${users} │ ${success} │ ${sent} │ ${received} │ ${response} │`);
            }
        });
        console.log('└────────────────┴──────┴──────┴───────┴──────────┴──────────┴────────────┘\n');

        // 전체 비교 분석
        this.printOverallAnalysis();
    }

    printOverallAnalysis() {
        const matchTotal = this.testResults.match.reduce((acc, r) => {
            if (r) {
                acc.messages += r.totalMessagesSent;
                acc.responseTime += parseFloat(r.avgResponseTime);
                acc.count++;
            }
            return acc;
        }, { messages: 0, responseTime: 0, count: 0 });

        const watchTotal = this.testResults.watch.reduce((acc, r) => {
            if (r) {
                acc.messages += r.totalMessagesSent;
                acc.responseTime += parseFloat(r.avgResponseTime);
                acc.count++;
            }
            return acc;
        }, { messages: 0, responseTime: 0, count: 0 });

        console.log('🔥 종합 분석:');
        console.log(`🏆 매칭 채팅 - 총 메시지: ${matchTotal.messages}개, 평균 응답: ${(matchTotal.responseTime / matchTotal.count).toFixed(2)}ms`);
        console.log(`⚽ 직관 채팅 - 총 메시지: ${watchTotal.messages}개, 평균 응답: ${(watchTotal.responseTime / watchTotal.count).toFixed(2)}ms`);
        
        console.log('\n📈 권장사항:');
        if (matchTotal.responseTime / matchTotal.count < watchTotal.responseTime / watchTotal.count) {
            console.log('✅ Kafka (매칭)가 더 안정적인 응답시간을 보여줍니다');
        } else {
            console.log('✅ Redis Pub/Sub (직관)가 더 빠른 응답시간을 보여줍니다');
        }
        
        console.log('💡 결론: 소규모 안정성은 Kafka, 대규모 실시간성은 Redis가 적합');
        
        console.log('\n🔥 ==========================================');
        console.log('    실제 채팅방 환경 성능 테스트 완료');
        console.log('🔥 ==========================================\n');
    }

    async cleanupAllConnections() {
        console.log('🧹 모든 연결 정리 중...');
        
        this.activeConnections.forEach(conn => {
            if (conn.ws.readyState === WebSocket.OPEN) {
                conn.ws.close();
            }
        });
        
        this.activeConnections = [];
        await this.sleep(3000); // 3초 대기
        console.log('✅ 연결 정리 완료');
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// 메인 실행
if (require.main === module) {
    console.log('🔥 실제 채팅방 환경 성능 테스트 시작!');
    console.log('📊 실제 사용 패턴 기반 - 소규모 vs 대규모 채팅방');
    console.log('🎯 매칭: 2-8명 채팅방 / 직관: 50-200명 채팅방');
    console.log('⚠️  WARNING: 실제 서버 환경 테스트 - 모니터링 필요\n');

    const test = new RealisticChatPerformanceTest();
    test.runRealisticTest()
        .then(() => {
            console.log('🎉 모든 실제 환경 테스트가 완료되었습니다!');
        })
        .catch((error) => {
            console.error('❌ 테스트 실행 중 오류 발생:', error.message);
        });
}

module.exports = RealisticChatPerformanceTest;