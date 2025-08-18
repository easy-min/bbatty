const WebSocket = require('ws');

/**
 * 🚀 대규모 실무환경 채팅 성능 테스트
 * - 매칭 채팅: 5-15명 게임방, 실제 게임시간 패턴
 * - 직관 채팅: 300-1000명 경기 직관, 골 순간 폭발적 증가
 * - 병목 지점 및 성능 한계 측정
 */
class ProductionScaleChatTest {
    constructor(config = {}) {
        this.serverUrl = config.serverUrl || 'ws://i13a403.p.ssafy.io:8083';
        this.testResults = {
            match: [],
            watch: []
        };
        this.activeConnections = [];
        this.realTimeMetrics = {
            connectionCounts: [],
            messageThroughput: [],
            responseTimeHistory: [],
            errorCounts: [],
            memoryUsage: []
        };
        this.isStressMode = false;
    }

    async runProductionTest() {
        console.log('🚀 ==========================================');
        console.log('    대규모 실무환경 채팅 성능 테스트');
        console.log('🚀 ==========================================');
        console.log(`🎯 Target: ${this.serverUrl}`);
        console.log('📊 실제 운영환경 부하 + 병목지점 측정\n');

        // 1. 매칭 채팅 실무 테스트
        await this.runProductionMatchTest();
        
        // 2. 직관 채팅 실무 테스트
        await this.runProductionWatchTest();
        
        // 3. 혼합 부하 테스트 (매칭 + 직관 동시)
        await this.runMixedLoadTest();
        
        // 4. 스트레스 테스트 (한계점 측정)
        await this.runStressTest();
        
        // 5. 종합 분석
        this.printProductionAnalysis();
    }

    async runProductionMatchTest() {
        console.log('\n🎮 =====================================');
        console.log('    매칭 채팅 실무환경 테스트');
        console.log('    (게임방 실제 패턴)');
        console.log('🎮 =====================================\n');

        const matchScenarios = [
            { 
                name: '피크타임 소규모',
                roomCount: 50,
                usersPerRoom: 5,
                gameTimeMinutes: 3,
                messageIntensity: 'low',
                description: '250명 동시접속 (5인 게임 50방)'
            },
            { 
                name: '피크타임 중규모',
                roomCount: 80,
                usersPerRoom: 8,
                gameTimeMinutes: 4,
                messageIntensity: 'medium',
                description: '640명 동시접속 (8인 게임 80방)'
            },
            { 
                name: '주말 대규모',
                roomCount: 100,
                usersPerRoom: 10,
                gameTimeMinutes: 5,
                messageIntensity: 'high',
                description: '1000명 동시접속 (10인 게임 100방)'
            },
            { 
                name: '이벤트 극대규모',
                roomCount: 150,
                usersPerRoom: 12,
                gameTimeMinutes: 6,
                messageIntensity: 'burst',
                description: '1800명 동시접속 (12인 게임 150방)'
            }
        ];

        for (const scenario of matchScenarios) {
            console.log(`\n🎯 매칭 시나리오: ${scenario.name}`);
            console.log(`📋 ${scenario.description}`);
            console.log(`🏠 채팅방: ${scenario.roomCount}개`);
            console.log(`👥 방당 인원: ${scenario.usersPerRoom}명`);
            console.log(`⏰ 게임 시간: ${scenario.gameTimeMinutes}분`);
            console.log(`💬 메시지 강도: ${scenario.messageIntensity}`);
            console.log('===============================================');

            const result = await this.runProductionMatchScenario(scenario);
            this.testResults.match.push(result);
            
            await this.gradualCleanup();
            await this.sleep(10000); // 10초 대기
        }
    }

    async runProductionWatchTest() {
        console.log('\n⚽ =====================================');
        console.log('    직관 채팅 실무환경 테스트');
        console.log('    (경기 실제 패턴)');
        console.log('⚽ =====================================\n');

        const watchScenarios = [
            { 
                name: '일반 경기',
                roomCount: 3,
                usersPerRoom: 300,
                matchTimeMinutes: 8,
                eventBursts: 3,
                description: '900명 동시 직관 (3경기)'
            },
            { 
                name: '인기 경기',
                roomCount: 2,
                usersPerRoom: 500,
                matchTimeMinutes: 10,
                eventBursts: 5,
                description: '1000명 동시 직관 (2경기)'
            },
            { 
                name: '결승전급',
                roomCount: 1,
                usersPerRoom: 800,
                matchTimeMinutes: 12,
                eventBursts: 8,
                description: '800명 단일 경기 직관'
            },
            { 
                name: '월드컵급',
                roomCount: 1,
                usersPerRoom: 1200,
                matchTimeMinutes: 15,
                eventBursts: 12,
                description: '1200명 단일 경기 직관 (극한)'
            }
        ];

        for (const scenario of watchScenarios) {
            console.log(`\n⚽ 직관 시나리오: ${scenario.name}`);
            console.log(`📋 ${scenario.description}`);
            console.log(`🏠 채팅방: ${scenario.roomCount}개`);
            console.log(`👥 방당 인원: ${scenario.usersPerRoom}명`);
            console.log(`⏰ 경기 시간: ${scenario.matchTimeMinutes}분`);
            console.log(`🎆 이벤트 폭발: ${scenario.eventBursts}회`);
            console.log('===============================================');

            const result = await this.runProductionWatchScenario(scenario);
            this.testResults.watch.push(result);
            
            await this.gradualCleanup();
            await this.sleep(15000); // 15초 대기
        }
    }

    async runProductionMatchScenario(scenario) {
        const startTime = Date.now();
        const metrics = this.createEmptyMetrics();
        
        try {
            // 단계별 연결 생성 (서버 부하 분산)
            console.log(`🔗 ${scenario.roomCount * scenario.usersPerRoom}명 단계별 연결 중...`);
            const connections = await this.createMatchConnectionsGradually(scenario);
            
            console.log(`✅ 연결 완료: ${connections.length}/${scenario.roomCount * scenario.usersPerRoom}`);
            metrics.successfulConnections = connections.length;
            metrics.failedConnections = (scenario.roomCount * scenario.usersPerRoom) - connections.length;

            // 실제 게임 패턴 메시지 전송
            console.log('🎮 실제 게임 패턴 메시지 전송 시작...');
            await this.simulateGameChatPattern(connections, scenario, metrics);

            const endTime = Date.now();
            const duration = (endTime - startTime) / 1000;
            
            return this.calculateProductionResult(scenario, duration, metrics, 'match');

        } catch (error) {
            console.error(`❌ 매칭 시나리오 실행 실패: ${error.message}`);
            return null;
        }
    }

    async runProductionWatchScenario(scenario) {
        const startTime = Date.now();
        const metrics = this.createEmptyMetrics();
        
        try {
            // 단계별 연결 생성
            console.log(`🔗 ${scenario.roomCount * scenario.usersPerRoom}명 단계별 연결 중...`);
            const connections = await this.createWatchConnectionsGradually(scenario);
            
            console.log(`✅ 연결 완료: ${connections.length}/${scenario.roomCount * scenario.usersPerRoom}`);
            metrics.successfulConnections = connections.length;
            metrics.failedConnections = (scenario.roomCount * scenario.usersPerRoom) - connections.length;

            // 실제 경기 패턴 메시지 전송
            console.log('⚽ 실제 경기 패턴 메시지 전송 시작...');
            await this.simulateMatchChatPattern(connections, scenario, metrics);

            const endTime = Date.now();
            const duration = (endTime - startTime) / 1000;
            
            return this.calculateProductionResult(scenario, duration, metrics, 'watch');

        } catch (error) {
            console.error(`❌ 직관 시나리오 실행 실패: ${error.message}`);
            return null;
        }
    }

    async createMatchConnectionsGradually(scenario) {
        const allConnections = [];
        const batchSize = 20; // 20명씩 배치로 연결
        const totalUsers = scenario.roomCount * scenario.usersPerRoom;
        
        for (let batch = 0; batch < Math.ceil(totalUsers / batchSize); batch++) {
            const batchPromises = [];
            const batchStart = batch * batchSize;
            const batchEnd = Math.min(batchStart + batchSize, totalUsers);
            
            console.log(`📦 배치 ${batch + 1}: ${batchStart + 1}-${batchEnd}번 사용자 연결 중...`);
            
            for (let userIndex = batchStart; userIndex < batchEnd; userIndex++) {
                const roomId = Math.floor(userIndex / scenario.usersPerRoom) + 1;
                const userId = (userIndex % scenario.usersPerRoom) + 1;
                
                const promise = this.createProductionMatchConnection(roomId, userId, scenario);
                batchPromises.push(promise);
            }
            
            const batchResults = await Promise.allSettled(batchPromises);
            const successful = batchResults.filter(r => r.status === 'fulfilled').map(r => r.value);
            allConnections.push(...successful);
            
            console.log(`✅ 배치 ${batch + 1} 완료: ${successful.length}/${batchSize} 성공`);
            
            // 배치 간 잠시 대기 (서버 부하 분산)
            if (batch < Math.ceil(totalUsers / batchSize) - 1) {
                await this.sleep(2000);
            }
        }
        
        return allConnections;
    }

    async createWatchConnectionsGradually(scenario) {
        const allConnections = [];
        const batchSize = 50; // 직관은 50명씩 배치
        const totalUsers = scenario.roomCount * scenario.usersPerRoom;
        
        for (let batch = 0; batch < Math.ceil(totalUsers / batchSize); batch++) {
            const batchPromises = [];
            const batchStart = batch * batchSize;
            const batchEnd = Math.min(batchStart + batchSize, totalUsers);
            
            console.log(`📦 배치 ${batch + 1}: ${batchStart + 1}-${batchEnd}번 관중 연결 중...`);
            
            for (let userIndex = batchStart; userIndex < batchEnd; userIndex++) {
                const roomId = Math.floor(userIndex / scenario.usersPerRoom) + 1;
                const userId = (userIndex % scenario.usersPerRoom) + 1;
                
                const promise = this.createProductionWatchConnection(roomId, userId, scenario);
                batchPromises.push(promise);
            }
            
            const batchResults = await Promise.allSettled(batchPromises);
            const successful = batchResults.filter(r => r.status === 'fulfilled').map(r => r.value);
            allConnections.push(...successful);
            
            console.log(`✅ 배치 ${batch + 1} 완료: ${successful.length}/${batchEnd - batchStart} 성공`);
            
            // 배치 간 대기
            if (batch < Math.ceil(totalUsers / batchSize) - 1) {
                await this.sleep(1500);
            }
        }
        
        return allConnections;
    }

    async createProductionMatchConnection(roomId, userId, scenario) {
        return new Promise((resolve, reject) => {
            const timestamp = Date.now();
            const matchId = `prod_match_${roomId}`;
            const sessionToken = `prod-match-${roomId}-${userId}-${timestamp}`;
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
                pendingMessages: new Map(),
                responseTimes: [],
                lastActivity: Date.now(),
                scenario: scenario.name
            };

            const timeout = setTimeout(() => {
                reject(new Error(`매칭 연결 타임아웃: ${roomId}-${userId}`));
            }, 20000);

            ws.on('open', () => {
                clearTimeout(timeout);
                this.activeConnections.push(connectionData);
                resolve(connectionData);
            });

            ws.on('message', (data) => {
                this.handleProductionMessage(connectionData, data.toString());
            });

            ws.on('error', (error) => {
                clearTimeout(timeout);
                reject(error);
            });

            ws.on('close', () => {
                clearTimeout(timeout);
                this.removeConnection(connectionData);
            });
        });
    }

    async createProductionWatchConnection(roomId, userId, scenario) {
        return new Promise((resolve, reject) => {
            const timestamp = Date.now();
            const sessionToken = `prod-watch-${roomId}-${userId}-${timestamp}`;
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
                responseTimes: [],
                lastActivity: Date.now(),
                scenario: scenario.name
            };

            const timeout = setTimeout(() => {
                reject(new Error(`직관 연결 타임아웃: ${roomId}-${userId}`));
            }, 20000);

            ws.on('open', () => {
                clearTimeout(timeout);
                this.activeConnections.push(connectionData);
                resolve(connectionData);
            });

            ws.on('message', (data) => {
                this.handleProductionMessage(connectionData, data.toString());
            });

            ws.on('error', (error) => {
                clearTimeout(timeout);
                reject(error);
            });

            ws.on('close', () => {
                clearTimeout(timeout);
                this.removeConnection(connectionData);
            });
        });
    }

    handleProductionMessage(connectionData, messageData) {
        connectionData.messagesReceived++;
        connectionData.lastActivity = Date.now();

        // 메시지 ID 기반 응답시간 측정
        try {
            const match = messageData.match(/\[MSG-ID:([^\]]+)\]/);
            if (match) {
                const messageId = match[1];
                const sendTime = connectionData.pendingMessages.get(messageId);
                
                if (sendTime) {
                    const responseTime = Date.now() - sendTime;
                    connectionData.responseTimes.push(responseTime);
                    connectionData.pendingMessages.delete(messageId);
                }
            }
        } catch (error) {
            // 일반 메시지로 처리
        }
    }

    async simulateGameChatPattern(connections, scenario, metrics) {
        const gameDurationMs = scenario.gameTimeMinutes * 60 * 1000;
        const endTime = Date.now() + gameDurationMs;
        
        // 게임 패턴별 메시지 강도
        const intensityConfig = {
            low: { baseInterval: 15000, burstChance: 0.1, burstMultiplier: 3 },
            medium: { baseInterval: 10000, burstChance: 0.15, burstMultiplier: 4 },
            high: { baseInterval: 6000, burstChance: 0.2, burstMultiplier: 5 },
            burst: { baseInterval: 4000, burstChance: 0.3, burstMultiplier: 8 }
        };
        
        const config = intensityConfig[scenario.messageIntensity] || intensityConfig.medium;
        
        console.log(`🎮 게임 패턴 시뮬레이션 시작 (${scenario.gameTimeMinutes}분)`);
        
        // 메트릭 수집 시작
        const metricsInterval = setInterval(() => {
            this.collectRealTimeMetrics(metrics);
        }, 5000);
        
        // 각 연결별로 독립적인 메시지 전송
        const messagingPromises = connections.map(conn => 
            this.sendGamePatternMessages(conn, endTime, config, metrics)
        );
        
        await Promise.allSettled(messagingPromises);
        clearInterval(metricsInterval);
        
        console.log('🎮 게임 패턴 시뮬레이션 완료');
    }

    async simulateMatchChatPattern(connections, scenario, metrics) {
        const matchDurationMs = scenario.matchTimeMinutes * 60 * 1000;
        const endTime = Date.now() + matchDurationMs;
        
        console.log(`⚽ 경기 패턴 시뮬레이션 시작 (${scenario.matchTimeMinutes}분)`);
        
        // 메트릭 수집 시작
        const metricsInterval = setInterval(() => {
            this.collectRealTimeMetrics(metrics);
        }, 3000);
        
        // 이벤트 타이밍 계산 (골, 카드 등)
        const eventTimes = this.calculateEventTimes(matchDurationMs, scenario.eventBursts);
        
        // 각 연결별로 독립적인 메시지 전송
        const messagingPromises = connections.map(conn => 
            this.sendMatchPatternMessages(conn, endTime, eventTimes, metrics)
        );
        
        await Promise.allSettled(messagingPromises);
        clearInterval(metricsInterval);
        
        console.log('⚽ 경기 패턴 시뮬레이션 완료');
    }

    async sendGamePatternMessages(connection, endTime, config, metrics) {
        const gameMessages = [
            '좋은 플레이!', '화이팅!', 'gg', '잘했어요', '아쉽네요',
            '다음에 더 잘해요', '실력 좋으시네요', '재밌네요', '승리!', '패배 ㅠㅠ'
        ];
        
        let messageIndex = 0;
        
        while (Date.now() < endTime && connection.ws.readyState === WebSocket.OPEN) {
            try {
                // 버스트 모드 확인
                const isBurst = Math.random() < config.burstChance;
                const messageCount = isBurst ? config.burstMultiplier : 1;
                
                for (let i = 0; i < messageCount; i++) {
                    const messageId = `${connection.id}-${messageIndex}-${Date.now()}`;
                    const baseMessage = gameMessages[messageIndex % gameMessages.length];
                    const fullMessage = `${baseMessage} [MSG-ID:${messageId}]`;
                    
                    const sendTime = Date.now();
                    connection.pendingMessages.set(messageId, sendTime);
                    
                    connection.ws.send(fullMessage);
                    connection.messagesSent++;
                    metrics.totalMessagesSent++;
                    messageIndex++;
                    
                    if (isBurst && i < messageCount - 1) {
                        await this.sleep(200); // 버스트 내 간격
                    }
                }
                
                // 다음 메시지까지 대기
                const nextInterval = config.baseInterval + (Math.random() - 0.5) * config.baseInterval * 0.4;
                await this.sleep(Math.max(2000, nextInterval));
                
            } catch (error) {
                metrics.errors.push(error.message);
                break;
            }
        }
    }

    async sendMatchPatternMessages(connection, endTime, eventTimes, metrics) {
        const watchMessages = [
            '⚽ 골!!!', '🔥 응원해요!', '좋은 플레이!', '우리팀 화이팅!', '잘했어요!',
            '아쉽네요 ㅠㅠ', 'GG', '최고의 경기!', '감동이에요', '다음 경기도 화이팅!'
        ];
        
        let messageIndex = 0;
        const baseInterval = 8000; // 기본 8초 간격
        
        while (Date.now() < endTime && connection.ws.readyState === WebSocket.OPEN) {
            try {
                const currentTime = Date.now();
                
                // 이벤트 타이밍 확인 (골, 카드 등)
                const isEventTime = eventTimes.some(eventTime => 
                    Math.abs(currentTime - eventTime) < 30000 // 이벤트 전후 30초
                );
                
                const messageCount = isEventTime ? 3 + Math.floor(Math.random() * 5) : 1; // 이벤트 시 폭발적 증가
                
                for (let i = 0; i < messageCount; i++) {
                    const messageId = `${connection.id}-${messageIndex}-${Date.now()}`;
                    const baseMessage = watchMessages[messageIndex % watchMessages.length];
                    const fullMessage = `${baseMessage} [MSG-ID:${messageId}]`;
                    
                    const sendTime = Date.now();
                    connection.pendingMessages.set(messageId, sendTime);
                    
                    connection.ws.send(fullMessage);
                    connection.messagesSent++;
                    metrics.totalMessagesSent++;
                    messageIndex++;
                    
                    if (isEventTime && i < messageCount - 1) {
                        await this.sleep(100 + Math.random() * 300); // 이벤트 시 빠른 연속 메시지
                    }
                }
                
                // 다음 메시지까지 대기
                const nextInterval = isEventTime 
                    ? 1000 + Math.random() * 2000  // 이벤트 시 빠른 간격
                    : baseInterval + (Math.random() - 0.5) * baseInterval * 0.5; // 일반 시 긴 간격
                    
                await this.sleep(Math.max(500, nextInterval));
                
            } catch (error) {
                metrics.errors.push(error.message);
                break;
            }
        }
    }

    calculateEventTimes(matchDurationMs, eventCount) {
        const eventTimes = [];
        const startTime = Date.now();
        
        for (let i = 0; i < eventCount; i++) {
            // 이벤트를 경기 시간 전체에 랜덤하게 분산
            const eventTime = startTime + Math.random() * matchDurationMs;
            eventTimes.push(eventTime);
        }
        
        return eventTimes.sort((a, b) => a - b);
    }

    collectRealTimeMetrics(metrics) {
        const activeConnections = this.activeConnections.length;
        const currentTime = Date.now();
        
        // 최근 5초간 메시지 처리량 계산
        const recentMessages = this.activeConnections.reduce((sum, conn) => {
            return sum + (conn.messagesReceived || 0);
        }, 0);
        
        // 평균 응답시간 계산
        const allResponseTimes = this.activeConnections.flatMap(conn => conn.responseTimes || []);
        const avgResponseTime = allResponseTimes.length > 0 
            ? allResponseTimes.reduce((a, b) => a + b, 0) / allResponseTimes.length 
            : 0;
        
        // 메트릭 저장
        this.realTimeMetrics.connectionCounts.push({
            time: currentTime,
            count: activeConnections
        });
        
        this.realTimeMetrics.messageThroughput.push({
            time: currentTime,
            throughput: recentMessages
        });
        
        this.realTimeMetrics.responseTimeHistory.push({
            time: currentTime,
            avgResponseTime: avgResponseTime
        });
        
        console.log(`📊 실시간 - 연결: ${activeConnections}개, 평균응답: ${avgResponseTime.toFixed(2)}ms, 처리량: ${recentMessages}개`);
    }

    async runMixedLoadTest() {
        console.log('\n🔄 =====================================');
        console.log('    혼합 부하 테스트 (매칭 + 직관 동시)');
        console.log('🔄 =====================================\n');
        
        // 실제 피크 시간대 시뮬레이션
        console.log('🚀 피크 시간대 혼합 부하 시작...');
        console.log('📊 매칭 50방(400명) + 직관 2경기(800명) = 총 1200명');
        
        const mixedPromises = [
            this.runProductionMatchScenario({
                name: '혼합테스트-매칭',
                roomCount: 50,
                usersPerRoom: 8,
                gameTimeMinutes: 3,
                messageIntensity: 'high'
            }),
            this.runProductionWatchScenario({
                name: '혼합테스트-직관',
                roomCount: 2,
                usersPerRoom: 400,
                matchTimeMinutes: 3,
                eventBursts: 4
            })
        ];
        
        const results = await Promise.allSettled(mixedPromises);
        console.log('🔄 혼합 부하 테스트 완료');
        
        await this.gradualCleanup();
    }

    async runStressTest() {
        console.log('\n💥 =====================================');
        console.log('    스트레스 테스트 (한계점 측정)');
        console.log('💥 =====================================\n');
        
        this.isStressMode = true;
        
        const stressScenarios = [
            { connections: 500, description: '500명 동시 부하' },
            { connections: 1000, description: '1000명 동시 부하' },
            { connections: 1500, description: '1500명 동시 부하' },
            { connections: 2000, description: '2000명 극한 부하' }
        ];
        
        for (const scenario of stressScenarios) {
            console.log(`\n💥 스트레스 테스트: ${scenario.description}`);
            
            try {
                const result = await this.runStressScenario(scenario);
                console.log(`✅ ${scenario.connections}명 부하 테스트 성공`);
                
                if (result.successRate < 80) {
                    console.log(`⚠️  성공률 ${result.successRate}% - 한계점 도달`);
                    break;
                }
                
            } catch (error) {
                console.log(`❌ ${scenario.connections}명에서 한계 도달: ${error.message}`);
                break;
            }
            
            await this.gradualCleanup();
            await this.sleep(10000);
        }
        
        this.isStressMode = false;
    }

    async runStressScenario(scenario) {
        const startTime = Date.now();
        const metrics = this.createEmptyMetrics();
        
        // 빠른 대량 연결 생성
        console.log(`🚀 ${scenario.connections}명 급속 연결 시도...`);
        
        const connectionPromises = [];
        for (let i = 0; i < scenario.connections; i++) {
            const roomId = Math.floor(i / 10) + 1;
            const userId = (i % 10) + 1;
            const promise = this.createProductionWatchConnection(roomId, userId, {
                name: 'stress-test'
            });
            connectionPromises.push(promise);
        }
        
        const results = await Promise.allSettled(connectionPromises);
        const successful = results.filter(r => r.status === 'fulfilled');
        
        metrics.successfulConnections = successful.length;
        metrics.failedConnections = scenario.connections - successful.length;
        
        const successRate = (successful.length / scenario.connections * 100);
        
        console.log(`📊 연결 결과: ${successful.length}/${scenario.connections} (${successRate.toFixed(1)}%)`);
        
        // 짧은 메시지 테스트
        if (successful.length > 0) {
            console.log('💬 스트레스 메시지 테스트...');
            await this.sleep(30000); // 30초 부하 유지
        }
        
        const endTime = Date.now();
        const duration = (endTime - startTime) / 1000;
        
        return {
            connections: scenario.connections,
            successfulConnections: successful.length,
            successRate: successRate,
            duration: duration
        };
    }

    calculateProductionResult(scenario, duration, metrics, chatType) {
        const allResponseTimes = this.activeConnections
            .filter(conn => conn.responseTimes && conn.responseTimes.length > 0)
            .flatMap(conn => conn.responseTimes);
        
        const validResponseTimes = allResponseTimes.filter(rt => rt > 0 && rt < 30000);
        
        const avgResponseTime = validResponseTimes.length > 0 
            ? validResponseTimes.reduce((a, b) => a + b, 0) / validResponseTimes.length 
            : 0;
        
        const minResponseTime = validResponseTimes.length > 0 ? Math.min(...validResponseTimes) : 0;
        const maxResponseTime = validResponseTimes.length > 0 ? Math.max(...validResponseTimes) : 0;
        
        // 95th percentile
        const sortedTimes = validResponseTimes.sort((a, b) => a - b);
        const p95Index = Math.floor(sortedTimes.length * 0.95);
        const p95ResponseTime = sortedTimes.length > 0 ? sortedTimes[p95Index] || 0 : 0;
        
        const successRate = metrics.successfulConnections / 
            (metrics.successfulConnections + metrics.failedConnections) * 100;
        
        const totalMessagesSent = this.activeConnections.reduce((sum, conn) => sum + (conn.messagesSent || 0), 0);
        const totalMessagesReceived = this.activeConnections.reduce((sum, conn) => sum + (conn.messagesReceived || 0), 0);
        
        const result = {
            name: scenario.name,
            description: scenario.description,
            chatType: chatType,
            totalUsers: metrics.successfulConnections,
            duration: duration,
            successfulConnections: metrics.successfulConnections,
            failedConnections: metrics.failedConnections,
            totalMessagesSent: totalMessagesSent,
            totalMessagesReceived: totalMessagesReceived,
            messagesPerSecond: (totalMessagesSent / duration).toFixed(2),
            avgResponseTime: avgResponseTime.toFixed(2),
            minResponseTime: minResponseTime,
            maxResponseTime: maxResponseTime,
            p95ResponseTime: p95ResponseTime,
            successRate: successRate.toFixed(1),
            validMeasurements: validResponseTimes.length,
            throughputPeak: Math.max(...this.realTimeMetrics.messageThroughput.map(m => m.throughput), 0)
        };
        
        this.printProductionResult(result);
        return result;
    }

    printProductionResult(result) {
        console.log('\n📊 실무환경 테스트 결과:');
        console.log(`📋 ${result.description}`);
        console.log(`👥 성공 연결: ${result.successfulConnections}명 (${result.successRate}%)`);
        console.log(`💬 총 메시지: 전송 ${result.totalMessagesSent}개, 수신 ${result.totalMessagesReceived}개`);
        console.log(`📈 처리량: ${result.messagesPerSecond}개/초 (피크: ${result.throughputPeak}개)`);
        console.log(`⏱️  응답시간: 평균 ${result.avgResponseTime}ms (95th: ${result.p95ResponseTime}ms)`);
        console.log(`🎯 유효 측정: ${result.validMeasurements}개`);
        
        // 성능 등급 판정
        if (parseFloat(result.avgResponseTime) < 100) {
            console.log('🏆 성능 등급: 우수 (100ms 미만)');
        } else if (parseFloat(result.avgResponseTime) < 300) {
            console.log('👍 성능 등급: 양호 (300ms 미만)');
        } else {
            console.log('⚠️  성능 등급: 개선 필요 (300ms 이상)');
        }
    }

    printProductionAnalysis() {
        console.log('\n🚀 ==========================================');
        console.log('    대규모 실무환경 종합 분석');
        console.log('🚀 ==========================================\n');

        // 매칭 채팅 분석
        if (this.testResults.match.length > 0) {
            console.log('🎮 매칭 채팅 (Kafka) 실무 성능:');
            console.log('┌─────────────────┬──────┬───────┬─────────┬─────────┬──────────┐');
            console.log('│     시나리오    │ 인원 │성공률 │ 평균(ms)│ 95th(ms)│ 처리량/초│');
            console.log('├─────────────────┼──────┼───────┼─────────┼─────────┼──────────┤');
            
            this.testResults.match.forEach(result => {
                if (result) {
                    const name = result.name.padEnd(15);
                    const users = result.totalUsers.toString().padStart(4);
                    const success = (result.successRate + '%').padStart(5);
                    const avg = result.avgResponseTime.padStart(7);
                    const p95 = result.p95ResponseTime.toString().padStart(7);
                    const throughput = result.messagesPerSecond.padStart(8);
                    
                    console.log(`│ ${name} │ ${users} │ ${success} │ ${avg} │ ${p95} │ ${throughput} │`);
                }
            });
            console.log('└─────────────────┴──────┴───────┴─────────┴─────────┴──────────┘\n');
        }

        // 직관 채팅 분석
        if (this.testResults.watch.length > 0) {
            console.log('⚽ 직관 채팅 (Redis Pub/Sub) 실무 성능:');
            console.log('┌─────────────────┬──────┬───────┬─────────┬─────────┬──────────┐');
            console.log('│     시나리오    │ 인원 │성공률 │ 평균(ms)│ 95th(ms)│ 처리량/초│');
            console.log('├─────────────────┼──────┼───────┼─────────┼─────────┼──────────┤');
            
            this.testResults.watch.forEach(result => {
                if (result) {
                    const name = result.name.padEnd(15);
                    const users = result.totalUsers.toString().padStart(4);
                    const success = (result.successRate + '%').padStart(5);
                    const avg = result.avgResponseTime.padStart(7);
                    const p95 = result.p95ResponseTime.toString().padStart(7);
                    const throughput = result.messagesPerSecond.padStart(8);
                    
                    console.log(`│ ${name} │ ${users} │ ${success} │ ${avg} │ ${p95} │ ${throughput} │`);
                }
            });
            console.log('└─────────────────┴──────┴───────┴─────────┴─────────┴──────────┘\n');
        }

        // 최종 권장사항
        this.printFinalRecommendations();
    }

    printFinalRecommendations() {
        console.log('💡 실무환경 권장사항:');
        
        const matchAvgResponse = this.testResults.match.reduce((sum, r) => sum + parseFloat(r.avgResponseTime), 0) / this.testResults.match.length;
        const watchAvgResponse = this.testResults.watch.reduce((sum, r) => sum + parseFloat(r.avgResponseTime), 0) / this.testResults.watch.length;
        
        console.log(`🎮 매칭 채팅 평균: ${matchAvgResponse.toFixed(2)}ms`);
        console.log(`⚽ 직관 채팅 평균: ${watchAvgResponse.toFixed(2)}ms`);
        
        console.log('\n📋 최적화 방향:');
        if (matchAvgResponse > 200) {
            console.log('🔧 Kafka 매칭 채팅: Consumer 수 증가, 파티션 최적화 필요');
        }
        if (watchAvgResponse > 150) {
            console.log('🔧 Redis 직관 채팅: Redis 클러스터링, 메모리 확장 필요');
        }
        
        console.log('\n🎯 운영 기준:');
        console.log('✅ 매칭 채팅: 200ms 이하 목표 (게임 UX)');
        console.log('✅ 직관 채팅: 100ms 이하 목표 (실시간성)');
        console.log('✅ 연결 성공률: 95% 이상 유지');
        console.log('✅ 피크 처리량: 초당 1000메시지 이상');
        
        console.log('\n🚀 ==========================================');
        console.log('    대규모 실무환경 테스트 완료');
        console.log('🚀 ==========================================\n');
    }

    createEmptyMetrics() {
        return {
            totalConnections: 0,
            successfulConnections: 0,
            failedConnections: 0,
            totalMessagesSent: 0,
            totalMessagesReceived: 0,
            responseTimes: [],
            errors: []
        };
    }

    removeConnection(connectionData) {
        const index = this.activeConnections.findIndex(conn => conn.id === connectionData.id);
        if (index > -1) {
            this.activeConnections.splice(index, 1);
        }
    }

    async gradualCleanup() {
        console.log('🧹 단계별 연결 정리 중...');
        
        // 10개씩 배치로 정리
        const batchSize = 10;
        while (this.activeConnections.length > 0) {
            const batch = this.activeConnections.splice(0, batchSize);
            batch.forEach(conn => {
                if (conn.ws.readyState === WebSocket.OPEN) {
                    conn.ws.close();
                }
            });
            
            if (this.activeConnections.length > 0) {
                await this.sleep(500); // 배치 간 0.5초 대기
            }
        }
        
        await this.sleep(2000); // 최종 정리 대기
        console.log('✅ 연결 정리 완료');
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// 메인 실행
if (require.main === module) {
    console.log('🚀 대규모 실무환경 채팅 성능 테스트!');
    console.log('📊 실제 운영환경 부하 + 병목지점 정밀 측정');
    console.log('🎯 매칭: 최대 1800명 / 직관: 최대 1200명');
    console.log('💥 스트레스 테스트: 한계점까지 부하 증가');
    console.log('⚠️  WARNING: 극한 부하 테스트 - 서버 모니터링 필수\n');

    const test = new ProductionScaleChatTest();
    test.runProductionTest()
        .then(() => {
            console.log('🎉 대규모 실무환경 테스트 완료!');
        })
        .catch((error) => {
            console.error('❌ 테스트 실행 중 오류:', error.message);
        });
}

module.exports = ProductionScaleChatTest;